# Balance record

What was changed after the game was complete, why, and what it did. Newest first. The numbers come from the bot (`tests/bot.ts`), which plans one turn at a time; they show
tendencies, not what a person can do.

## The last blow counts, and 鬼火 as it was (December 2026)

Rules, asked for by the player; no campaigns were played for them.

- **What happens at a fall also happens at the last one.** The battle used to end the moment the last enemy was down: it did not explode, its thorns did not prick, and the gold of 懸賞首, the HP of 血桜 and the healing half of a technique were lost. Now an action of the player is finished first (`acting`, `settle` in `battle.ts`); of what is left of it only that is done which outlives the battle (`LASTING`). No card is drawn and no question asked on an empty field. If the explosion of the last enemy takes the whole party along, the battle is still won.
- **鬼火** no longer burns its neighbours and has 34 HP again instead of 42 (save version 27).
- **Giving up without a fight**: places with a story of their own no longer do, sixteen of the 38 nameless places. Unifying the realm takes a few more battles.
- **古い砥石** keeps the fee for taking a card away at 500 for good; before, it still rose with every seat that fell (1,130 after the first).
- **修羅の化身** now costs the leader 6 HP, by the user's decision: 5 剣気 every turn for 1 energy had no price. The other 修羅 cards stay as they are, 修羅の道 too.

## Stories cost no action (December 2026)

Visiting the story of a place is free, by the user's decision, and works with no action left. A descent into a labyrinth still costs one, also right after the story that found the way; before, the story's action covered it, so the two
together cost the same as ever. Only the descent after the attack that put out a star stays free.

Same seeds before (51aa726) and after, 1,000 campaigns each. The bot visits as soon as it can.

| | Before | After |
|---|---|---|
| Won | 818 of 1,000 | 813 of 1,000 |
| Red / blue / yellow / black, of 250 | 216 / 186 / 225 / 191 | 203 / 194 / 223 / 193 |
| Turns, red / blue / yellow / black | 21.0 / 21.1 / 18.6 / 19.8 | 19.8 / 20.7 / 17.9 / 19.0 |

**No difference in wins can be told**; a campaign is a little under one turn shorter, since three or four stories a campaign no longer take the place of an attack.

## Three great creatures with an idea of their own (December 2026)

八岐ノ大蛇 (heads that fall), がしゃどくろ (hands that hold) and 天狐 (a procession that walks past) were made anew; がしゃどくろ has 104 HP instead of 96, 八岐ノ大蛇 112 instead of 98 and no block of its own any more. Nine groups led by them, 60 battles each at level 8 with
decks of 24 cards, won before and after: 八岐ノ大蛇 82 / 93 / 100 and 83 / 100 / 100 %, がしゃどくろ 97 / 97 / 92 and 95 / 98 / 97 %, 天狐 73 / 68 / 78 and 70 / 68 / 80 %. Whether the procession is broken at once, after one round or let pass makes little difference on the average (71 / 76 / 77 % beside
two 白狐, 73 / 75 / 73 % beside two 子狐, 100 battles each): it depends on the deck, as it should. The bot always breaks it at once. No campaigns were played for this.

## 雪ん子, made anew (December 2026)

The user found the first version far too easy. Child and ball are one enemy now (HP 56), come with two others, and the ball costs everybody 150 HP in the third round. With the people and the deck a campaign starts with (40 battles each, red / blue / yellow / black): whoever goes for the child first wins every battle and keeps 86 / 99 / 90 / 89 % of their HP; a bot that does not know what the ball does wins 0 / 30 / 100 / 100 %. More HP hardly changes the first row, so it was left at that. 雪の山路 of the third stage, with the decks of that time: always won, 82 / 79 / 85 / 86 % (30 battles each).

## One 鎌鼬 again, and rest for unspent actions (December 2026)

The three brothers rarely stood together once every place had groups of its own, so 鎌鼬 is one creature with the values the middle brother had, and eleven groups have other companions in their stead. Against the people and the deck a campaign starts with (48 battles each, 12 for every nation) every battle was won; HP the party has left: 82 to 99 %, the other groups of the same places and difficulties 87 to 100 %.

The player's people regain 50 % of their HP after a turn with one action left and all of it with two or more (user's rule, 2026-12-29). No campaigns were played for this: the bot does not save actions, so it would not show what the rule is worth.

## Enemies with a character of their own, second part (December 2026)

骸兵, 雪ん子 with their 雪玉, 土蜘蛛 and のっぺらぼう were made anew. Against the people and the deck a campaign starts with (60 battles each) every battle was won; HP the party has left, red / blue / yellow / black: 骸兵 ×3 73 / 68 / 95 / 76 %, 蜘蛛の巣 76 / 95 / 91 / 98 %, 夜鳴き蕎麦 99 / 95 / 100 / 97 %. The bot sees the hidden move of のっぺらぼう: for people it may be different. No campaigns were played for this.

## Enemies with a character of their own, first part (December 2026)

Every enemy begins with the move it is about, named generals use their technique on the second turn, and five groups were made anew: 子河童, 鎌鼬, 鬼火, the ogres and 塗壁. Whoever leaves the field yields no experience and no
money. Nobody beside a wandering general is a splinter of a star any more.

Same seeds before (ea3022e) and after, 1,000 campaigns each, the usual way.

| | Before | After |
|---|---|---|
| Won | 801 of 1,000 | 818 of 1,000 |
| Red / blue / yellow / black, of 250 | 200 / 187 / 221 / 193 | 216 / 186 / 225 / 191 |
| Turns, red / blue / yellow / black | 20.7 / 21.1 / 18.5 / 19.5 | 21.0 / 21.1 / 18.6 / 19.8 |
| Enemies who did what they are about before they fell | 43% | about 65% (red 63, blue 79, yellow 59, black 59; 12 campaigns each) |

**No difference in wins can be told** (±3.5 points for all four together, ±7 for one nation). The goal of 90% for the last line is missed: a third still falls in the first turn or two, before its first move. More would take more HP for everybody, which is left for the next part.

The new groups against the people and the deck a campaign starts with (100 battles each, HP the party has left; won every time):

| | Knows it | Does not know it |
|---|---|---|
| 子河童 ×3, 85 HP each | 93%, 5.3 turns | 87%, 6.3 turns |
| 小鬼 ×2, 111 HP each | 87%, 4.9 turns | |
| 鎌鼬 ×3, 81 HP each | 95%, 3.2 turns | |
| 塗壁, 鬼火, 子狐 | 85%, 4.8 turns | |
| 鬼火 ×3, 78 HP each | 82%, 3.3 turns | |

**How it was settled.** With 78 HP a 子河童 was no harder than a foot soldier; at 96 HP the difference between knowing and not knowing grew to nine points, but the battle took six turns either way. The three brothers began at 63 HP and
fell before the third had done anything. Groups that had two ogres beside a stronger leader have one now: with two, 大嶽丸 was won in 91% instead of 98%.
**Attack cards played** are 60% against 子河童 and 51% against 小鬼, but 70% against plain 野武士; against the other three they stay about the same, since there the question is whom to strike, not whether.
**The bot** knows the courtesy (`courteous` in `tests/bot.ts`); `RUDE=1` takes it away. `npx vite-node tests/measure.ts first` measures the first groups.

## Garrisons that stay worn down, and rivals that rest (December 2026)

Rules, not numbers: every won battle grants its card, no ordinary battle yields a relic, a step of development takes three turns instead of five and finds the story of the place, parties are one to three people with nobody
added, an enemy who is struck down is gone for good, and a rival attacks, takes a general into service or rests.

Same seeds before (f505aec) and after, 60 campaigns for each nation and way.

| | Usual way, before | after | Straight, before | after |
|---|---|---|---|---|
| Won | 190 of 240 | 185 of 240 | 159 of 240 | 165 of 240 |
| Red / blue / yellow / black | 43 / 43 / 54 / 50 | 47 / 44 / 52 / 42 | 30 / 43 / 50 / 36 | 39 / 40 / 51 / 35 |
| Turns to win | 20.3 | 19.3 | 25.3 | 20.2 |
| Attempts at the first lord | 2.0 | 1.6 | 4.8 | 3.6 |

**No difference in wins can be told** with so few campaigns (±7 points for all four together, ±16 for one nation). **The straight march is five turns shorter:** a lord's bodyguards who fell do not stand there again at the next attempt.
**What the bot does not show.** It stops taking cards at 24, so more cards a turn hardly change its deck; a person who takes every card gets a bigger one. It finds two to six relics fewer in a campaign.
`boldness` in `campaign.ts` is now the chance that a rival uses its turn to march: 50 / 55 / 60 / 65 % in the four stages, the rest is shared evenly between recruiting and resting.

## After the balance audit (December 2026)

Changes that came out of the audit, one after the other. No new rule, only numbers and effects the game had. Campaign figures are differences on the same seeds.

### 1. The first lord

| | Level | Bodyguards of stage | Block at the start |
|---|---|---|---|
| First lord | 6 → 7 | 弐 → 参 | 32 → 60 |

**Why.** Marching straight at the capitals was to be hard, and it still won 70 % of the campaigns against 85 % on the usual way. A lord's wounds stay, so weak parties got through by coming again.
**Measured before it went in.** Straight 70 → 63 % (320 campaigns, ±7), the usual way 86 → 85 % (200). The first attempt at the first lord on the usual way succeeds in 38 % instead of 57 %, 2.3 attempts instead of 1.6; a campaign takes 21.2 turns.
**Measured again on more seeds, it does less than that.** See section 6: the march gets longer and bloodier, but in the end it succeeds about as often as before.
**Also tried.** Level 8, 3.3 times the HP and 90 block: straight 60 %, but the first attempt falls to 30 % for everybody. Less healing at home: no effect.

### 2. The black nation without hidden help

**Why.** Black won as often as the others only because the game quietly gave the lords 35 % less HP against it and their soldiers two levels less. None of its styles could beat a third lord with a finished deck.
Neither more rounds nor more block changed that in the trials; more damage did.

**What was done.** (1) Cards and advice that did not fit together were put right. (2) Everything black shoots, throws or burns with hits about 15 % harder, powder included. 百雷, its strongest card, stays at 5 a round. (3) The help on the map is gone
(`EDGE_AGAINST` has no entry for black any more). The last battle was not touched.

| Card | Before | After |
|---|---|---|
| 抱え大筒 | 28, powder twice | 32, three times |
| 国崩し | 46, bursts for 18, powder twice | 53, 21, three times |
| 千貫筒 | 20, powder three times | 23, four times |
| 落城の一撃 | 28 | 32, powder twice |
| 跳弾 / 三段の構え | 4 / 10 | 7 / 16 |
| 石火矢 | 24, bursts for 12 | 32, 16 |
| 焙烙火矢 / 投げ焙烙 | 11 (6) / 10 (6) | 15 (9) / 13 (9) |
| 点火 | +6 | +12 |
| 種子島 / 二連筒 / 三段撃ち / 釣瓶撃ち | 14 / 9×2 / 12×3 / 7×2 | 16 / 10×2 / 14×3 / 8×2 |
| 短筒 / 鎧砕き / 試し撃ち / 至近弾 / 引き撃ち / 山刀 | 9 / 11 / 13 / 25 / 9 / 8 | 10 / 13 / 15 / 29 / 10 / 9 |
| 狙撃 / 掃射 / 早撃ち / 撃ち尽くし / 睨み筒 / 火樽 / 使い込んだ銃 | 15 / 9 / 7×2 / 7 / 5 / 8 / 9 | 17 / 10 / 8×2 / 8 / 6 / 9 / 10 |
| 鉄砲三段 / 千里眼の銃 / 轟天雷 / 火龍の咆哮 / 筒先の壁 / 火薬庫爆破 | 9×3 / 14 / 20 / 16 / 5 / 16 | 10×3 / 16 / 23 / 18 / 6 / 18 |
| 退き焙烙 / 裂け目撃ち / 二の玉 / 龍眼の一弾 | 12 (8) / 16 / 12 / 38 | 14 (9) / 18 / 14 / 44 |
| 木砲 / 大筒 / 臼砲 / 砲台 / 天下砲 / 子母砲 / 神鳴りの巨砲 | 11 / 22 / 9 / 13 / 48 / 12 (+6) / 58 | 13 / 25 / 10 / 15 / 55 / 14 (+7) / 66 |
| 据え付け大筒 / 焙烙仕込み / 爆ぜ玉の工夫 | 7 / 9 / 12 | 8 / 10 / 14 |
| Powder: 火薬筒 / 土塁 / 火薬調合 / 徹甲弾 / 伏せ火縄 / 火薬奉行 | 8 / 6 / 15 / 12 / 12 / 10 | 9 / 7 / 17 / 14 / 14 / 12 |

Advice of the styles: 狙撃 gets 早合 and 物見櫓; 大筒 loses 万全の備え; 籠城 has 伏せ火縄 instead of 早合 and 尽きぬ弾倉; 焙烙 gets 撃ち尽くし, 早撃ち and 二連筒, and its text now says that 破れ makes shots heavier, not explosions.

**Measured** (200 black campaigns, both with the stronger first lord): 83 → 79.5 % (±7.5), so the help is gone without a loss that could be told from chance. First attempts 20 / 31 / 32 → 9 / 31 / 20 %, attempts 2.3 / 2.0 / 2.0 → 2.6 / 2.0 / 2.1.
Finished decks within three attempts at a third lord: 狙撃 48 → 59 %, 籠城 83 → 98 %, the others stay at 93 to 100 %.

### 3. Cards with too little reason to be taken

**Why.** They were weaker than the average card of their nation and no better in their own style: at the same energy another card simply did more. Prices stay, only the effects grow. 青ノ国 was left alone on purpose.

| Card | Before | After | Worth in the card trials, before → after |
|---|---|---|---|
| 傷口抉り | 9 | 11 | -3.1 → -1.9 |
| 仁王立ち | 24 block | 30 | -2.9 → -1.3 |
| 鎧の隙 | 破れ 1 | 破れ 2 | -2.3 → -3.6 |
| 冴え太刀 | 18 | 20 | -2.0 → -1.4 |
| 大業物 | +12 | +15 | -1.4 → -1.7 |
| 奥義・剣舞 | 46 | 54 | -1.8 → -1.0 |
| 剣鬼 | 剣気 3 a round | and 3 at once | -2.9 → +0.4 |
| 瞑想 | 35 mana | and draws a card | -2.3 → -2.6 |
| 言霊 | +6 | +8 | -2.3 → -1.7 |
| 控えの銃 | 4 rounds once the belt is empty | and 3 at once | -3.6 → -3.6 |
| 使い込んだ銃 | 10 | 13 | -2.2 → -0.9 |
| 和睦 | next turn 3 energy less | 1 less | -3.2 → -0.7 |
| 兵糧の備え | keeps the energy for the next turn | and adds 1 | -2.7 → -3.5 |
| 下剋上 | takes at most 80 HP | 60 | +4.7 → +2.8 |

0 is the average card of the nation; the error is about ±2 (colourless ±1), so several of these moves are chance.
**A limit of the trials.** The bot values a lasting effect by its number and plays it too early when the number is high. 跳弾 and 三段の構え show it: with their old, weaker numbers the same battles went better (+2 points).
Read low scores of 鎧の隙, 控えの銃, 兵糧の備え and such cards with that in mind.
**兵糧の備え in a deck without end.** It can pile up energy there, as it could before; three such decks, 40 battles each against a third lord, won no more often than without the card. 爆ぜ玉の工夫 was looked at again and stays: it is weak alone and pays in its own style.

### 4. People for hire: tried and taken back

**What was tried.** Lower base salaries (and with them lower hiring prices) for six people who are no better than an 足軽: 弓衆 170 → 100, 刀鍛冶 160 → 110, 猟師 100 → 70, 飛脚 120 → 80, 漁師 80 → 60, 薬売り 100 → 80.
**What it did.** With everything else in place the straight march wins 70.9 % with the lower pay and 68.3 % without (1,280 campaigns on the same seeds, +2.7 ±3.1), against 67.0 % before the audit. The lower pay alone is not proven to be the cause,
but with it the whole set of changes makes the straight march easier than before (+4.0 ±3.4), without it no difference can be told (+1.3 ±3.6). A first reading of +8.8 on 640 campaigns was mostly the luck of those seeds.
Part of what is left is the bot, which hires the dearest first and no longer ran into the 弓衆.
**So** the six cost what they cost before. What stays is the sentence in the guide on what hiring is for: as many people as guards and administration need, and the best administrator at home.

### 5. Heirlooms nobody noticed, and names

| Heirloom | Before | After |
|---|---|---|
| 采配の軍配 | every third attack card draws 1 | and gives 3 block |
| 南蛮胴 | 12 block in round 3 | and 1 every round |
| 平蜘蛛の釜 | an empty hand draws 2 | 3 |
| 剛力の籠手 | +5 on cards for 2 or more | +8 |
| 剣聖の木刀 | begins with 剣気 2 | 3 |
| 鉄の守り札 | begins with 6 block | 9 |
| 城門の閂 | 30 % of the block stays | 40 % |
| 口入れ屋の帳面 | hiring 25 % cheaper | and salaries 10 % lower |

**Why.** Having them changed next to nothing in the trials, and two of them are rare finds for 2,600 gold.
**Measured** (12,000 battles): each of the seven that matter in battle moved up by 0.2 to 1.6 points, about the size of the error (±1.4). They are a little less weak, none is strong.

**Names.** 2ドロー＆攻撃 was a working title: 巻物斬り. 修羅道 was a style and a legend at once: the card is 修羅の化身. 抱え大筒 is no cannon: 抱え筒. Saved games keep working, for the ids stay. (Older entries below use the old names.)
清めの塩 and 陣中食 are no longer advised for 護摩, nor 清めの塩 for 厄神, where they did harm.

### 6. All together

Same seeds before (233c8bf) and after. The usual way takes land first, the straight march attacks a capital as soon as it can reach one.

| | Usual way, before | after | Straight, before | after |
|---|---|---|---|---|
| Campaigns | 800 | 800 | 1,280 | 1,280 |
| Won | 84.0 % | 82.2 % (-1.8 ±3.4) | 67.0 % | 68.3 % (+1.3 ±3.6) |
| Red / blue / yellow / black | 86 / 81 / 90 / 81 | 79 / 73 / 91 / 88 | 56 / 63 / 77 / 72 | 60 / 71 / 78 / 63 |
| Turns to win | 20.0 | 20.2 | 22.7 | 24.6 |
| First attempt at the first lord | 51 % | 28 % | 1 % | 0 % |
| Attempts at the three lords | 1.7 / 2.4 / 1.6 | 2.3 / 2.1 / 1.5 | 4.5 / 1.8 / 1.7 | 5.8 / 1.6 / 1.5 |
| First capital falls on turn | 11.3 | 12.6 | 14.3 | 18.4 |
| Battles lost / people dead | 8.4 / 3.9 | 10.1 / 4.4 | 14.2 / 6.8 | 17.1 / 8.0 |

**Reached.** The first lord takes two to three attempts; the usual way stays between 80 and 90 % and at 20 turns; black holds its own without hidden help.
**Not reached.** The straight march was to win 63 % or less. It costs four turns, three battles and a life more than before, but whoever survives it wins as often, for a lord's wounds stay and land comes in on the way: 22 places by the time the first lord falls.
A still stronger first lord (level 8, 90 block) did not bring it down clearly either (67.7 %, 640 campaigns).
**Land pays.** Going for the first capital with 0 / 10 / 20 / 30 / 45 places wins 68 / 72 / 82 / 95 / 96 % (1,280, 160, 800, 160 and 160 campaigns).
**Wider apart.** The nations now lie 18 points apart instead of 9 (±7 for one nation). Blue is the lowest and stays so on purpose: no adjustment is to help it.

## Heavier cards (December 2026)

**What was wrong.** "The cards feel cheap": of a nation's 72 to 76 cards 26 to 31 % cost no energy and only 11 to 18 % cost two or more. Counted card by card, the characters of Slay the Spire
have 10 to 17 % at 0 and 22 to 30 % at 2 or more. Fewer zeros alone would have made everything cost 1; dearer cards alone would have weakened all four nations by 1.6 to 4 points (both were tried).

**What was done.** The size of the pools stays, for more cards would mean seeing the same card less often. 38 cards hardly anybody plays went out, 40 new ones came in, almost all at 2 and 3,
and 54 others changed their price together with their effect. Eleven of the twelve new cards at 3 last for the whole battle. No new rule was made: every new card uses effects the game had.

| Nation | Cards | Energy 0 / 1 / 2 / 3 or more / all, before | After | Its model in Slay the Spire |
|---|---|---|---|---|
| 赤ノ国 | 75 → 75 | 31 / 53 / 11 / 3 / 3 | 19 / 55 / 19 / 7 / 1 | Ironclad 17 / 53 / 22 / 7 / 1 |
| 青ノ国 | 74 → 75 | 27 / 59 / 11 / 3 / 0 | 17 / 53 / 17 / 8 / 4 | Silent 15 / 56 / 15 / 6 / 7 |
| 黄ノ国 | 76 → 75 | 29 / 62 / 9 / 0 / 0 | 19 / 56 / 16 / 8 / 1 | Defect 17 / 55 / 15 / 8 / 4 |
| 黒ノ国 | 72 → 74 | 26 / 54 / 15 / 4 / 0 | 14 / 58 / 16 / 9 / 3 | Watcher 10 / 61 / 17 / 8 / 4 |
| 無色 | 37 → 37 | 46 / 35 / 14 / 5 / 0 | 35 / 24 / 32 / 8 / 0 | - |

**How it was measured.** The bot played 400 campaigns with each version on the same seeds, and 180 that went straight for the capitals; every style fought each lord 120 times. A row of campaigns moves by five points from luck alone. A second bot that prefers cards at 2 and 3 went from 85 to 80 % over 400 campaigns: the game became a little harder, most for 青ノ国 (6 to 9 points). That is accepted: 青ノ国 gets no help for it, by decision of the owner.

| Nation | Campaigns won | Turns | Straight for the capitals |
|---|---|---|---|
| 赤 | 87% → 84% | 19.6 → 20.7 | 51% → 49% |
| 青 | 79% → 73% | 19.8 → 20.6 | 64% → 69% |
| 黄 | 94% → 90% | 18.6 → 18.9 | 84% → 78% |
| 黒 | 83% → 81% | 19.1 → 19.7 | 71% → 71% |
| All | 86% → 82% | 19.3 → 19.9 | 68% → 67% |

| Lord | Falls at the first attempt | Attempts |
|---|---|---|
| 1 | 56% → 54% | 1.6 → 1.6 |
| 2 | 28% → 32% | 2.3 → 2.3 |
| 3 | 55% → 54% | 1.5 → 1.6 |

Decks that won a campaign, energy 0 / 1 / 2 / 3 or more / all (the model: finished decks of that character):

| Nation | Before | After | Model |
|---|---|---|---|
| 赤（アイアンクラッド） | 23 / 62 / 10 / 2 / 3 | 15 / 62 / 15 / 7 / 0 | 14 / 60 / 22 / 4 / 1 |
| 青（サイレント） | 18 / 64 / 16 / 2 / 0 | 13 / 58 / 19 / 9 / 2 | 17 / 64 / 12 / 3 / 4 |
| 黄（ディフェクト） | 21 / 68 / 10 / 0 / 0 | 15 / 59 / 16 / 10 / 1 | 18 / 64 / 11 / 5 / 2 |
| 黒（ウォッチャー） | 22 / 60 / 13 / 4 / 0 | 12 / 63 / 13 / 9 / 2 | 15 / 56 / 20 / 8 / 2 |

**Kept in mind.** Pieces of the circles (decks that go round without end) cost no mana. 73 cards of the pools cost mana before, 51 do now, because many of the zeros that cost mana went back to costing energy; the prices follow the same rule
as before (a turn uses 50 at the very most). 山彦, 百雷 and 火薬奉行 stay the strongest cards of their nations on purpose: a card for 3 that lasts must be worth the turn it takes.
Old saves: a card that left becomes its heir (`HEIRS_21` in `src/engine/save.ts`).

**Slips of the finger.** With more cards that spend all energy, a few small rules: such a card cannot be played with no energy left, nor one that spends all mana with less than 10; 妙手 needs a card in hand that costs energy; 開眼 doubles every second
attack at most, however many copies lie there; 他流試合 does not offer cards that need rounds to a nation without any.

**Without end, but not off the screen.** 不落の城 keeps block for good and 石垣固め doubles it, so a black deck built for it wins the longer the battle lasts (54 of 100 against the last lord with two copies, 13 without). That is a
reward for building it and stays; block stops at 999 (`blockMost`). 静中の動 keeps the hand but never states and curses, which would have filled it for good.

### The cards

**赤ノ国** (0 / 1 / 2 / 3 or more / X): 75 cards: 31 % / 53 % / 11 % / 3 % / 3 %, 14 with mana → 75 cards: 19 % / 55 % / 19 % / 7 % / 1 %, 10 with mana

| Card | Cost | Effect |
|---|---|---|
| ~~鎧通し~~ | 2 | out |
| ~~気合~~ | 0 | out |
| ~~背中合わせ~~ | 0+5 | out |
| ~~血止め~~ | 0 | out |
| ~~心眼~~ | 1 | out |
| ~~攻防一体~~ | 0+5 | out |
| ~~逆上~~ | 1 | out |
| ~~五月雨斬り~~ | X | out |
| **開眼** (new) | 3 | 剣気4を得る。攻撃札を使うたび、会心の気が5たまる |
| **静中の動** (new) | 3 | 味方全員に防壁12。番を終えても手札が残る（邪魔な札は除く） |
| **円陣** (new) | 2+5 | 味方全員に防壁14と反撃5 |
| **鞘の内** (new) | 2+5 | 味方全員に防壁14。剣気5を得る |
| **命の灯** (new) | 2 | 味方全員に防壁20 |
| **鎧の隙** (new) | 2 | 札を1枚引く。合ごとに、最初の攻撃札を使うと、HPの最も多い敵に破れ1 |
| **鬼面斬り** (new) | 2 | 敵全体に14ダメージと弱体1 |
| **血時雨** (new) | 2 | 敵全体に14ダメージ。与えた傷の50%、大将のHPを回復 |
| 峰打ち | 1 → 2 | 敵1体に15ダメージ。倒しきらず、HP1を残す → 敵1体に30ダメージ。倒しきらず、HP1を残す |
| 居合 | 1 → 2 | 敵1体に10ダメージ。攻撃札を使う前なら2倍 → 敵1体に20ダメージ。攻撃札を使う前なら2倍 |
| 連撃の構え | 0+5 → 1 | 同じ番に攻撃札3枚ごとに、味方全員に防壁9 → 同じ番に攻撃札3枚ごとに、味方全員に防壁12 |
| 気の鎧 | 0+5 → 1 | 剣気を得るたび、味方全員に防壁3 → 剣気を得るたび、味方全員に防壁4 |
| 連環の型 | 0+5 → 1 | 同じ番に攻撃札3枚ごとに、札を1枚引く → 同じ番に攻撃札3枚ごとに、札を2枚引く |
| 仁王立ち | 2 | 味方1人に防壁18と挑発1 → 味方1人に防壁24と挑発1 |
| 大業物 | 0+10 → 1+5 | 気力2以上の札の一撃のダメージ+12 |
| 死中の活 | 2 | 敵全体に11ダメージ。大将のHPが半分以下なら2倍 → 敵全体に15ダメージ。大将のHPが半分以下なら2倍 |
| 返り血 | 0+10 → 1 | 攻撃札が当たるたび、相手に裂傷1 → 攻撃札が当たるたび、相手に裂傷2 |
| 不動心 | 2 → 3 | 反撃が、番が過ぎても消えない → 反撃が、番が過ぎても消えない。味方全員に反撃4 |

**青ノ国** (0 / 1 / 2 / 3 or more / X): 74 cards: 27 % / 59 % / 11 % / 3 % / 0 %, 13 with mana → 75 cards: 17 % / 53 % / 17 % / 8 % / 4 %, 11 with mana

| Card | Cost | Effect |
|---|---|---|
| ~~吹き矢~~ | 0 | out |
| ~~口封じ~~ | 0 | out |
| ~~隙を突く~~ | 0 | out |
| ~~急所突き~~ | 1 | out |
| ~~隠し刃~~ | 1 | out |
| ~~毒酒~~ | 1 | out |
| ~~急所見切り~~ | 0+10 | out |
| ~~伝染~~ | 1 | out |
| **鳥兜** (new) | 3 | 札・固有技・道具で与える毒+6。敵全体に毒3 |
| **矢継ぎ早** (new) | 3 | 「手裏剣」3枚を手札に加える。同じ番に攻撃札3枚ごとに、気力2を得る |
| **神出鬼没** (new) | 3 | 札を2枚引く。合ごとに引く札+3枚 |
| **電光石火** (new) | 3 | 札を3枚引く。この番、手札の札すべての気力-3 |
| **待ち伏せ** (new) | 2 | 味方全員に防壁9。攻撃札を使わずに番を終えると、次の番の気力+1 |
| **水蜘蛛** (new) | 2+5 | 味方全員に防壁11。大将に身かわし1 |
| **忍び装束** (new) | 2 | 味方全員に防壁9。「手裏剣」3枚を手札に加える |
| **捨て苦無** (new) | X | 気力をすべて使い、1につき1回、敵1体に9ダメージ。捨てられると、札を2枚引く |
| **刃時雨** (new) | X | 気力をすべて使い、1につき1回、敵全体に8ダメージ |
| 影縫い | 0+5 | 敵1体に8ダメージと封印1 → 敵1体に8ダメージと封印2 |
| 暗器仕込み | 0+10 → 1 | 気力0の攻撃札の一撃のダメージ+4 → 気力0の攻撃札の一撃のダメージ+5 |
| 流れ矢 | 0+5 → 1 | 札を捨てるたび、ランダムな敵に6ダメージ → 札を捨てるたび、ランダムな敵に8ダメージ |
| 煙遁 | 1 → X | 味方全員に防壁8。捨てられると、味方全員に防壁5 → 気力をすべて使い、1につき味方全員に防壁7。捨てられると、味方全員に防壁5 |
| 吹き針の雨 | 1 → 2 | ランダムな敵に毒2を4回 → ランダムな敵に毒3を4回 |
| 受け身 | 0+5 → 1 | 札を捨てるたび、味方全員に防壁4 → 札を捨てるたび、味方全員に防壁6 |
| 影法師 | 3 | 敵1体に36ダメージ。この番に捨てた札1枚ごとに気力-1 → 敵1体に44ダメージ。この番に捨てた札1枚ごとに気力-1 |
| 起爆 | 0 → 0+5 | 敵全体の罠を、その場で働かせる → 敵全体に罠4。敵全体の罠を、その場で働かせる |
| 毒煙幕 | 1 → 2 | 合ごとに、敵全体に毒3 → 合ごとに、敵全体に毒4 |
| 朧月 | 3 → 2 | 味方全員に霞1 |
| 多重影分身 | 2 → 3 | 合ごとに、最初に使う札が2回働く |

**黄ノ国** (0 / 1 / 2 / 3 or more / X): 76 cards: 29 % / 62 % / 9 % / 0 % / 0 %, 18 with mana → 75 cards: 19 % / 56 % / 16 % / 8 % / 1 %, 12 with mana

| Card | Cost | Effect |
|---|---|---|
| ~~身削ぎの祈祷~~ | 0 | out |
| ~~念仏~~ | 0 | out |
| ~~座敷童~~ | 1 | out |
| ~~形代流し~~ | 0 | out |
| ~~言霊縛り~~ | 0+5 | out |
| ~~祟り神~~ | 0+10 | out |
| ~~丑三つ時~~ | 1 | out |
| ~~呪術・領域切断~~ | 1+30 | out |
| ~~龍脈~~ | 1 | out |
| **言霊** (new) | 3 | 呪術の札の一撃のダメージと死相+6 |
| **山彦** (new) | 3 | 合ごとに、最初に使う札が2回働く |
| **万灯会** (new) | 3 | 札を放棄するたび、自国の札をでたらめに1枚得る |
| **護法童子** (new) | 2 | 式神を呼ぶたび、味方全員に防壁5 |
| **禊の水** (new) | 2 | 味方全員に防壁10。水の式を呼ぶ |
| **荒神の炉** (new) | 2 | 味方全員に防壁14。手札を1枚放棄する |
| **九字の印** (new) | X | 気力をすべて使い、1につき味方全員に防壁7 |
| **龍脈の奔流** (new) | 2 | 霊力をすべて使い、10につき敵全体に5ダメージ |
| 人魂 | 0+10 → 1+5 | 敵全体に5ダメージと死相5 → 敵全体に7ダメージと死相7 |
| 百物語 | 1 → 2 | 敵1体に放棄した札の数×10ダメージ → 敵1体に放棄した札の数×12ダメージ |
| 召鬼 | 2 | 火の式を2体呼ぶ → 火の式を3体呼ぶ |
| 厄除けの注連縄 | 0+5 → 1 | 状態札か呪い札を引くたび、味方全員に防壁7 → 状態札か呪い札を引くたび、味方全員に防壁10 |
| 巫女の舞 | 0+5 → 1 | 固有技を使うたび、敵全体に16ダメージ。初手 |
| 時止め | 1+30 → 3 | 敵全体に気絶1 → 敵全体に気絶1。次の番に引く札+2枚 |
| 火宅 | 2 → 3 | 「守」と「策」の札は気力0になり、使うと放棄される |
| 禍津の契り | 1 → 2 | 状態札と呪い札を気力0で使える。使うと放棄し、札を2枚引く |
| 泰山府君 | 2 → 3 | 合ごとに、式神をでたらめに1体呼ぶ → 式神をでたらめに1体呼ぶ。合ごとに、式神をでたらめに1体呼ぶ |
| 九尾の召喚 | 1 → 2 | 火・水・風・闇の式をすべて呼ぶ |

**黒ノ国** (0 / 1 / 2 / 3 or more / X): 72 cards: 26 % / 54 % / 15 % / 4 % / 0 %, 14 with mana → 74 cards: 14 % / 58 % / 16 % / 9 % / 3 %, 10 with mana

| Card | Cost | Effect |
|---|---|---|
| ~~弾込め~~ | 1 | out |
| ~~貫き玉~~ | 1 | out |
| ~~散らし玉~~ | 1 | out |
| ~~台尻打ち~~ | 1 | out |
| ~~焙烙玉~~ | 1 | out |
| ~~早込めの構え~~ | 0+5 | out |
| ~~夜なべの弾作り~~ | 1 | out |
| ~~砲列~~ | 1 | out |
| **車撃ち** (new) | 3 | 弾を3発込める。砲術の札の一撃のダメージ+6 |
| **不落の城** (new) | 3 | 味方全員に防壁10。防壁が、番が過ぎても消えない |
| **馬防柵** (new) | 2 | 合ごとに、味方全員に防壁7 |
| **逆寄せ** (new) | 2 | 敵全体に最も厚い防壁と同じダメージ |
| **伏せ火縄** (new) | 2 | 味方全員に防壁10。火薬12を詰める |
| **持ち楯** (new) | 2 | 味方全員に防壁7。気力のかかる次の札を、気力0で使える |
| **退き焙烙** (new) | 2 | 敵1体に12ダメージ。爆発で、ほかの敵にも8ダメージ。味方全員に防壁13 |
| **裂け目撃ち** (new) | 1 | 弾1発を使う。敵1体に16ダメージ。破れの相手には2倍 |
| **二の玉** (new) | 0 | 弾1発を使う。敵1体に12ダメージ。倒せば手札に戻る |
| **撃ち直し** (new) | 1 | 捨札から1枚選び、手札に戻す。弾を2発込める |
| 投げ焙烙 | 0+5 → 1 | 敵1体に8ダメージ。爆発で、ほかの敵にも5ダメージ → 敵1体に10ダメージ。爆発で、ほかの敵にも6ダメージ |
| 竹束の陣 | 0+5 → 1 | 弾を込めるたび、味方全員に防壁5 → 弾を込めるたび、味方全員に防壁8 |
| 砲術秘伝 | 0+10 → 1 | 砲術の札の一撃のダメージ+2 → 砲術の札の一撃のダメージ+3 |
| 臼砲 | 2 → 1 | 弾1発を使う。2番後の始めに、敵全体へ34ダメージの大筒を据える → 次の番の始めに、敵全体へ9ダメージの大筒を据える。札を1枚引く |
| 砲術指南 | 0+10 → 1+5 | 据えた大筒のダメージ+6 → 据えた大筒のダメージ+10 |
| 掃射 | 2 → X | 弾3発を使う。敵全体に6ダメージを3回 → 弾2発を使う。気力をすべて使い、1につき1回、敵全体に9ダメージ |
| 爆ぜ玉の工夫 | 0+10 → 1+5 | 札の爆発のダメージ+10 → 札の爆発のダメージ+12 |
| 鉄砲三段 | 3 | 弾3発を使う。敵全体に9ダメージを3回 → 弾3発を使う。敵全体に9ダメージを3回。この番の攻撃札1枚ごとに気力-1 |
| 一斉砲撃 | 0+10 → 1+10 | 据えた大筒をすべて、今すぐ放つ。ダメージ+8 → 据えた大筒をすべて、今すぐ放つ。ダメージ+16 |
| 百雷 | 2 → 3 | 残りの弾をすべて撃つ。弾1発につき1回、敵全体に6ダメージ → 残りの弾をすべて撃つ。弾1発につき1回、敵全体に5ダメージ |
| 徹甲弾 | 0+10 → 1+5 | 弾で倒した一撃の余りが、最もHPの多い敵に当たる → 火薬12を詰める。弾で倒した一撃の余りが、最もHPの多い敵に当たる |
| 火薬奉行 | 1 → 3 | 合ごとに、火薬7を詰める → 合ごとに、火薬10を詰める |
| 火薬庫爆破 | 2 → X | 敵全体に32ダメージ → 気力をすべて使い、1につき敵全体に16ダメージ |
| 焙烙仕込み | 0+10 → 1+5 | 弾を使って1体を撃つと、爆発でほかの敵にも7ダメージ → 弾を使って1体を撃つと、爆発でほかの敵にも9ダメージ |
| 火龍の咆哮 | 0+10 → 1+10 | 弾2発を使う。敵全体に11ダメージ。破れの相手には2倍 → 弾2発を使う。敵全体に16ダメージ。破れの相手には2倍 |

**無色** (0 / 1 / 2 / 3 or more / X): 37 cards: 46 % / 35 % / 14 % / 5 % / 0 %, 14 with mana → 37 cards: 35 % / 24 % / 32 % / 8 % / 0 %, 8 with mana

| Card | Cost | Effect |
|---|---|---|
| ~~空城の計~~ | 0+10 | out |
| ~~技の冴え~~ | 0+5 | out |
| ~~助太刀~~ | 1 | out |
| ~~勝ち鬨~~ | 1 | out |
| ~~大将交代~~ | 0 | out |
| **一味同心** (new) | 3 | 味方全員に防壁8。味方全員が受ける一撃のダメージ-4 |
| **車懸かりの陣** (new) | 2 | 捨札をすべて山札に戻す。番ごとに一度、山札を切り直すと気力2を得る |
| **妙手** (new) | 2 | 手札を1枚選び、この戦の間、気力0で使えるようにする |
| **威風堂々** (new) | 2 | この戦の間、敵1体の一撃のダメージ-5 |
| **印地打ち** (new) | 0 | 敵1体に5ダメージ。札を1枚引く |
| 鶴翼の陣 | 2 | 敵全体に手札の数×3ダメージ → 敵全体に手札の数×4ダメージ |
| 総崩れ | 1 | 敵全体の防壁と良い状態を消す → 敵全体の防壁と良い状態を消す。敵全体に破れ1 |
| 殿軍 | 1+10 → 2 | 味方1人に防壁26 → 味方1人に防壁28 |
| 捕り縄 | 0 | この番の捕縛を、もう一度試せる。札を1枚引く → 敵1体に12ダメージ。倒しきらず、HP1を残す。この番の捕縛を、もう一度試せる |
| 懸賞首 | 1 → 2 | 敵1体に12ダメージ。倒せば金200を得る → 敵1体に24ダメージ。倒せば金250を得る |
| 破城槌 | 3+15 → 3 | 敵1体に64ダメージ → 敵1体に44ダメージ。防壁のある敵には2倍 |
| 籠城 | 0+10 → 2 | 合の始めに、防壁の50%が残る → 味方全員に防壁10。合の始めに、防壁の50%が残る |
| 先見の明 | 0+15 → 2 | 合ごとに引く札+1枚 → 合ごとに引く札+2枚 |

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
