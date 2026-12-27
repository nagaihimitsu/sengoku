# 天下布札（てんかふさつ）

Sengoku-inspired territory conquest combined with three-character deck-building combat.
The game text is Japanese; code and documentation are English. TypeScript + Vite + Preact, no backend.

## Setup

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev        # development server (open the printed URL)
npm run build      # type-check and build to dist/
npm run preview    # serve the build
npm test           # rule tests, including whole automated campaigns
npm run e2e        # plays the real UI in Chromium at desktop and phone size (needs a `playwright` install on NODE_PATH; ONLY=tunes,depths runs only those parts)
npx vite-node tests/balance.ts   # bot win rates over whole campaigns, for tuning
npx vite-node tests/measure.ts foes|sites|cards|decks|lords   # how hard each fight is, what each card and deck is worth (append a nation to measure only that one)
npx vite-node tests/choices.ts   # do the choices matter: whole campaigns played without something, or with another plan (append rows; N=campaigns per nation, F=one nation, SET='P.deathChance = 0' tries other numbers)
npx vite-node tests/ambit.ts     # how soon the rival lords get what they are after while the bot plays (F=nation, N=campaigns, SET as above)
npx vite-node tests/last.ts      # the last battle by itself: GATHER=1 F=red FILES=red.json keeps where campaigns stood before it, FILES=red.json,blue.json fights it (STARS=burning stars)
npx vite-node tests/styles.ts    # how every deck style fares from the first weeks to the last battle (append styles or nations; N=battles, CELLS=0,4,8)
```

`dist/` is static with relative URLs: put it on any web host. (Opening `index.html` through `file://` does not work; browsers block modules there.)

## How to play

1. Choose the red, blue, yellow or black nation. Losing your capital (marked 本拠) ends the game.
2. The round spaces and castles on the map are the territories; the roads between them decide what is adjacent. Tap one for details. Spaces with a pulsing vermilion ring and crossed swords can be attacked. Land that belongs to nobody and has no guard can be occupied from next door for free; the rival nations do the same. A flag instead of swords marks a nameless group that would rather **give up without a fight** (降伏): that takes one action and brings the land, but no experience and no spoils.
   A turn has **two actions** (行動, shown at the top of the map), and one more for every rival capital you have taken. An attack and a story or a descent into a labyrinth cost one each, in any order. Everything else is free. Unspent actions are lost; they are refilled when your next turn begins.
3. Every warrior is in one of three states, and changing it is free, costs no action and heals nobody:
   - **Defence** (守備): one per territory. When the place is attacked, its defender is always the commander, and **two of the defenders of places right beside it** come to help and nobody else, so it matters who stands next to whom; foot soldiers fill the gaps.
   - **Administration** (内政): one per territory; to change them, take the present one out first. They **develop the place by themselves** (開発: five turns for each of three steps, which bring income, a stronger start in defence and new people for hire), raise the block with which its defenders start a battle, notice its stories, and **they alone change its income**: the talent of a defender counts for nothing there. They never fight for it. If the place falls, with or without a battle, they may be captured or killed.
   - **Undeployed** (待機): only they can be sent on a sortie. The bar at the lower edge of the map shows who they are.

   Development needs no button, no action and no gold: every turn that passes with an administrator in place counts one. Without one it rests, and what has been reached stays for whoever comes next. The panel of the place shows the step, the turns counted and the turns left.

   A territory without a defender falls without a battle, whoever governs it. Rivals defend by another rule: every place of theirs has three defenders of its own, whom an attack next door neither weakens nor calls. Its panel also shows its 備え, the block they start with. Who governs a place of a rival cannot be found out.
4. Battle: three warriors share one deck. Cards cost 気力 (energy); tapping a warrior uses their technique for 霊力 (mana). The label over an enemy shows its next action; tap the enemy for its habits and full move list. From battle turn 9 enemies grow angrier each turn.
   On a phone or tablet, touching a card or a warrior first shows what it does in large type. Then press 「使う」, touch the card again, or push it up and let go; cards with a target go on the glowing enemy or friend. Slide sideways to leaf through the hand.
   The round medallions are **consumable items** (道具), kept apart from the deck, three at most. Use one at any moment of your turn: it costs neither energy nor mana, does not count as a card, and is gone afterwards.
   HP carries over between battles, won or lost. Everyone regains 20% of their maximum when a full turn ends, so rotate your warriors.
5. An enemy at 10 HP or lower can be captured (one attempt per battle turn). Captives join you if you win.
6. Tapping a territory opens a compact panel: its defender with HP and block, its income with the basic amount and the bonus, who governs it, how far it is developed and what has become of its story, all without scrolling. Each of these opens its details in the same panel: where every coin comes from, who would come to help, developing the place, its story. At an enemy place they tell who you will face and how to deal with them. Winning offers one card and some gold. The first capture of a castle or landmark also yields a relic, and a rival capital a choice of three treasures, each strong but with a drawback. Battles and stories together give at most one new card per full turn; cards bought from the merchant or carried out of a labyrinth are separate.
7. The lord in a rival capital is held up by **three supports** (支え), shown in the panel of the place. Each one that falls makes the assault lighter, and you may also attack with all of them standing: 外郭 falls when you hold every place beside the capital, 両翼 when named warriors of that nation serve you (one half each), 兵糧 when the nation is down to half of the land it once had, or when you buy up its rice from the merchant.
   Land taken from a rival starts **restless** (不穏): it costs gold instead of paying any. An administrator brings it to peace (平穏) in two to five turns, by their gift for government, and in half the time if they come from that nation; a defender alone keeps things as they are; with nobody posted the people rise (一揆) after five turns. What cannot be held can be let go on the spot. Coloured signs on the map count the turns: 穏2, 不穏, 揆3.
   配置のおまかせ at the lower edge of the map proposes a post for everybody without one, defenders at the borders and administrators behind them. Strike out what you do not like and post the rest at one touch; the best three stay free to march.
   Taking a rival capital gives you all of that nation's land and something of its art for good: red +1 energy, blue +2 cards drawn, yellow +40 mana, each per battle turn, and black a bombardment of 8 on all enemies at the start of every battle turn.
   Every rival lord also has an **ambition** (大名の野望) of their own, shown with its progress in the state of the realm (the purse above the map) and as flags on the places it is about: red wants to break three places of other nations held by named warriors, blue three of four places on the water, yellow three of four holy places, black three of the four castles without a lord. Hold one of those places and you stand in the way. A lord who gets there has one form and 25% HP more, and the rivals attack you more often; in return that seat leaves **two** treasures instead of one.
   The world grows more dangerous in four stages, whichever nation you attack first and whether you attack or wait. The button above the map shows the present stage and how far off the next one is.
   With each new stage a **star of ill omen** (凶星) falls on a castle or landmark, never on yours. Soldiers of the heavens hold the place and no nation goes near it. Take it and the star goes out; if a labyrinth lies below, its door stands open at once. Every star left burning makes the last enemy stronger.
8. A 「！」 over a place of yours means that one of its administrators has noticed something: the castle, landmark or pagoda has a story to tell. Tap it to visit: this uses one action, and each place tells its story once.
   Four castles hide more than one story. Leave an administrator there after the first, and one day they may notice a way down: see [Labyrinths](#labyrinths).
9. After a won battle and its rewards, a travelling merchant may appear with cards of your nation, a separate shelf of colourless cards, consumable items, relics and a paid card removal. Items also turn up after won battles, in stories and in vacant land you occupy. With more than fit on the belt, you choose what to leave behind.
10. 募兵 (recruiting) is open from every screen. It offers people of your own nation and people without a lord for gold, one of each kind at a time. On the first day only townspeople, foot soldiers and peasants answer; the rest come with **the land you hold and how far it is developed**: towns, castles, roads, barren land, mountains and forests, waters, temples. 条件待ち lists everybody who does not come yet, what it takes, how far you are and where to go next. Nobody who belongs to a rival nation can be hired. Named warriors are never for hire; capture them. Spirits are never for hire either; they join in stories and labyrinths.
11. **Thirty people** can serve you, hired, captured and your own together. 暇を出す in the list of warriors lets anybody go: ordinary people can be hired again while the conditions hold, a named warrior disappears for a while and may come back as an enemy. When a battle brings in more captives than there are places, its result screen asks who has to go (or which captive to turn away) and cannot be left before that.
12. 図鑑 (title screen and 設定) lists every card, relic, item, enemy and term.
13. When the last rival capital falls, the lord of the heavens comes down at once: the **last battle** (総力戦). It is three battles in a row with three warriors each, nobody twice, so it takes nine people who are fit to fight; the window of the last sortie counts them for you. The game proposes the teams and you may change them. A general of the heavens who beats you in the first or second battle waits behind the third and steps in for whoever falls there. A battle you have won stays won, and nobody dies in this one.
    Losing the third battle, or resting a turn so that wounds heal, lets the dark swallow part of your land from the borders inwards: three places the first time, twice as many each time after. When it reaches your capital, the game is lost. Beat the lord of the heavens to win.

Progress autosaves in the browser; 設定 has a separate manual save, and 書き出し・読み込み takes a campaign out as a file or as text and brings it in again, on another device too. The title screen can bring one in as well.

## Structure

| Path | Purpose |
| --- | --- |
| `src/data/` | Warriors, cards, relics, consumable items (`items.ts`), territories, factions, stories of places (`sites.ts`), enemy behaviour (`foes.ts`), who fights beside whom (`encounters.ts`), balance (`config.ts`), generated descriptions |
| `src/data/styles.ts` | The styles (流派): which cards make up each archetype, how it fights, wins and fails ([docs/STYLES.md](docs/STYLES.md)) |
| `src/data/campaign.ts` | The four stages: when they begin, who takes the field, how bold the rivals are, what every creature grows into |
| `src/engine/battle.ts` | Combat rules. Pure state plus an event list the UI animates |
| `src/engine/strategy.ts` | Turns, conquest, economy, progression, rewards, saves |
| `src/engine/ai.ts` | The world without the player: progress of the campaign, rival nations, independent groups |
| `src/engine/supports.ts` | The three supports of a rival lord, all worked out from the state of the campaign |
| `src/engine/unrest.ts` | Restless land: how it is calmed, when it rises, letting it go |
| `src/engine/ambition.ts`, `src/data/ambitions.ts` | What each rival lord is after, how far they are, the extra step a nation takes towards it |
| `src/engine/stars.ts` | Stars of ill omen: where they fall, who holds the place, putting them out |
| `src/engine/finale.ts`, `src/data/finale.ts` | The last battle: the three battles, teams, who joins the third, the dark |
| `src/engine/posting.ts` | 配置のおまかせ: a proposal of posts for everybody without one |
| `src/engine/sites.ts` | Stories of places: noticing, visiting, choices, consequences |
| `src/engine/dungeon.ts` | Labyrinths: discovery, the party, steps, chests, stairs, lords, what is remembered |
| `src/data/dungeons/` | The four labyrinths, one file each: floors, groups, traps, events, lord. `tale-kit.ts` has the words their stories are written with |
| `src/engine/shop.ts` | The travelling merchant: arrival, stock, prices, card removal |
| `src/engine/legacy.ts` | The formulas of older saves, used only to upgrade them |
| `src/engine/archive.ts` | A campaign as a piece of text (`TENKA1.` and compressed JSON), and back; whatever cannot be read is turned down |
| `src/data/recruits.ts` | When each ordinary person can be hired: the kinds of land and a table of conditions |
| `src/data/growth.ts` | What each warrior gains with their level: traits, paths, technique, last ability |
| `src/ui/kit.tsx`, `cards.tsx`, `warriors.tsx`, `relics.tsx`, `items.tsx` | Building blocks shared by all screens: buttons, windows, counters, cards, portraits, ability lists, the belt of items |
| `src/ui/holds.tsx` | What the screens show of supports and restless land |
| `src/ui/heavens.tsx` | What they show of ambitions and stars, and the news of both |
| `src/ui/screens/` | One file per screen; `battle.tsx`, `hand.tsx` and `map.tsx` stand beside them |
| `src/ui/styles/` | The design system: `tokens.css` holds colours, type and speeds, the others follow the same split as the components |
| `src/ui/art.ts`, `pictures.ts`, `item-art.ts` | Characters, scenes, card and item art drawn from data |
| `src/ui/sfx.ts`, `settings.ts` | Synthesised sounds, vibration, and the player's preferences |
| `src/data/music.ts` | The music as scores: fifteen pieces, and which one belongs to which scene |
| `src/ui/synth.ts`, `bgm.ts`, `bgm-worker.ts` | The instruments that play the scores into memory (in a worker), and the player that lays the sections end to end and fades between scenes |
| `tools/build_brush.py` | Cuts the brush typeface down to the characters it writes. Extend `TEXT` there when a banner needs a new one |
| `tools/build_map.py` | Traces the painted roads and prepares the castle recolours from `assets-src/map.png` (`npm run map`; needs numpy, scipy, pillow) |

**Add a warrior**: append one `w(...)` entry in `src/data/warriors.ts`. Use `hire(...)` for an ordinary person who can be recruited, with a line in `growth.ts` and one in `recruits.ts` ([how](#recruiting-and-the-thirty-places)). **Add a card**: append one entry in `src/data/cards.ts` and put its id under a [style](#cards). **Add a relic**: `relics.ts`. **Add a consumable item**: one entry in `items.ts` and one drawing in `ui/item-art.ts`; the text comes from the effects. **Add a story**: `sites.ts`. **Add an enemy**: `foes.ts` for its moves, `encounters.ts` for its companions, `campaign.ts` for the stage at which a nation raises it or the line it belongs to. **Add a stage**: append one entry to `STAGES` and one column to `MUSTER` and `LINEAGES` in `campaign.ts`, and widen the type `Stage`.
Descriptions, figures, roster and combat follow from the data. **Change the map**: edit `src/data/territories.json` (spaces) and `roads.json` (connections), then `npm run map`.

## Damage and levels

- **A card deals the number written on it.** Warriors have no attack, defence or luck. Whatever changes a number is an effect the player can see: a flat bonus from a leader skill, trait, relic or stance is added first, then 攻勢 ×1.3, 弱体 ×0.75, 破れ ×1.4 and 会心 ×2 apply, then block. The chosen card lists every step (内訳), and `Part[]` in `battle.ts` is where they are recorded. The announced number of an enemy is the number it deals.
- **会心 is a gauge, not a chance.** It fills with attack cards when somebody in the party has a source for it, and doubles the next attack card when full.
- **Warriors differ by what they do.** The leader's leader skill and the traits of everyone standing work for the whole party, so three warriors make a combination. The leader wields the cards; techniques belong to their owner.
- **Levels** (`growth.ts`): each gives a little maximum HP without healing. Named warriors start with a trait, which grows stronger at 3, choose one of two paths at 5, improve their technique at 7 and gain a last ability at 10. Recruits stop at 7 with two steps. Whoever is behind the nation's best gains 20% more experience per missing level, at most double, so late recruits catch up and a rotating party loses little.

## Campaign

`campaign.ts` is one table for everything that changes with time. `GameState.progress` drives it: one point a turn, and one for every four spaces the four nations together have added to what they held at the start. It never falls, and no rule asks which nation has fallen or how many have.

| Stage | From | Rivals | Open country | Lords in their own castle, without rice |
| --- | --- | --- | --- | --- |
| 壱 群雄割拠 | 0 | Foot soldiers and ordinary warriors, two generals | 子狐, 子河童, 小鬼, 山犬, ... | One form |
| 弐 戦火拡大 | 6 | Specialists of the nation, four generals | 妖狐, 大河童, 赤鬼, 狼, ... with status effects and formations | A second form at 75% HP |
| 参 妖魔跳梁 | 13 | Elites who disrupt cards, six generals | 白狐, 黒河童, 獄卒鬼, 千疋狼, ... | A third form at 50% |
| 肆 天下争乱 | 21 | Legends of the nation, all generals, two sieges a turn | 天狐, 地獄河童, 大嶽丸, 八岐ノ大蛇, ... | A fourth form at 25% |

- **Early raids**: a lord is four levels ahead of his soldiers in the first stage, three in the second and two after that (`lead`), because a captured seat is worth one more action a turn for good.
- **No jumps**: generals arrive one a turn, two soldiers a turn are replaced, and the groups of the open country grow up one by one. Levels rise by one for four points of progress, up to 12 for people without a name.
- **Lords** (`phases` in `foes.ts`): red cuts back after every third attack card, blue calls shadow clones and spoils the hand, yellow summons, curses and hides behind a barrier, black fires on everyone every turn and calls gunners. Changing form shakes off 弱体, 破れ, 気絶, 封印 and 惑い; poison, wounds, death marks and traps stay. What a blow has left over goes on into the new form but never beyond it, so no form can be skipped. A lord always holds the seat of the nation, with the best two guards of the stage beside him.
- **Supports** (`supports.ts`): with all three standing the lord has 30% more HP (`supportBulk` for each), knows one form more than the table says (at most all four), has the two bodyguards of the stage beside him, his party starts with the block of the seat, and he is fully healed at the end of every turn. 外郭 takes away the block, each half of 両翼 turns a bodyguard into a foot soldier, 兵糧 takes away the extra form and the healing. There are always three defenders. Nothing about it is stored but what was bought (`GameState.rice`) and the largest size of each nation (`GameState.peak`).
- **No standing still**: a foe with several forms that has lost a round to a stun cannot be stunned in the next (`steady` in `battle.ts`, shown as 不屈). Without that, one technique could hold a lord still for a whole battle.
- **The black nation** holds the centre castle and is about one step ahead as a rival (`EDGE`): two levels, one more general, one more recruit a turn, and bodyguards of the next stage beside its lord. `EDGE_AGAINST` evens out the four nations: rivals are two levels higher and their lords 30% tougher for whoever leads yellow, and a level lower, with lords 30% weaker, for whoever leads black (cannons suffer most from the block of a seat).

### Ambitions

`AMBITIONS` names what each lord wants: a list of places, or duels, and how many are enough. The state holds only the duels a nation has won and the turn in which an ambition came true (`GameState.ambitions`); everything else is read from the map. From turn 5 on (`questFrom`) a nation that has not got there yet may take one step a round towards it besides its usual march, against anybody but the player. What it wants also weighs a little in where it marches (`aimPull`). An ambition that has come true stays true, even if the places are lost again. The nation of the player has none, and neither has one that has fallen.

### Stars of ill omen

`fallStar` runs whenever a new stage begins, so three fall in a campaign. The first looks for a castle near the player whose labyrinth nobody has found, the others for any castle or landmark near by. Whoever was there is gone, the place becomes neutral and is held by the group `hoshi2`, `hoshi3` or `hoshi4` of the stage. No nation attacks it and its soldiers never march. Taking the place puts the star out (`putOut`) and opens the labyrinth below without the story that usually leads there. A story of the castle that has not been told yet is still there to be told.

### The last battle

`GameState.finale` holds the three teams, which battle is next, which are won, who has joined the third and how many nights have passed, and it is saved after each battle, so the game can be put down in between. `RANKS` lists the enemies of the three. The lord of the heavens takes one form beyond the first and one more for every star that still burns, with 15% more HP for each (`starBulk`). `finaleAgainst` evens out the nations: black decks empty themselves early and suffer most from long battles, blue ones the least. There are no unrest, risings, stars or wanderers while it lasts.

## The other nations

- **Soldiers**: a rival raises 2 to 4 people a turn, whatever its purse, and more when hardly anyone is left; money is a matter for the player alone.
- **Land**: rivals staff what they hold, occupy vacant land next door for free, then weigh every neighbour by the chance to win and the worth of the place. They do not march without a fair chance, but a rival that has sat still for three turns marches at worse odds. They do not take each other's capitals: each lord stays for the player.
- **Mercy**: the guarded places of the player are attacked at most once a turn by all rivals together (twice in the last stage), one more for every eight places the player holds (`landPerSiege`), and in the first two stages the next turn is quiet.
- **備え of their places**: capitals, castles and landmarks always have a defensive bonus, which grows with each of the four stages (`FORTS` in `campaign.ts`: 28 to 42 block for a capital, 5 to 14 for a landmark). Ordinary places of a rival nation start without one and are fortified one after the other as the war goes on (`FORTIFIED`), always more weakly than a castle or landmark. Independent groups build nothing in the open country. The bonus counts in battles of the player.
- **War among the others** decides who holds the land and nothing else. Nobody is wounded, killed or captured, so waiting does not wear a rival down.
- **Independent groups** share one action a turn, and up to two more while people have risen against the player. They go for the player's places in reach first, the unguarded and weakly held before the strong, and turn on a rival only when none is in reach. A group driven out settles on vacant land later.

## Labyrinths

Under four of the neutral castles lies a labyrinth of five floors. They are optional: nothing in the campaign needs them. `dungeon.ts` holds the rules, everything else is data. Battles, stories, wounds, cards, relics and items are those of the rest of the game.

| Castle | Labyrinth | What it is | Traps and dangers | Lord |
| --- | --- | --- | --- | --- |
| 蒼海城 | 沈み宮 | A drowned palace whose guards never left their posts | Water, poison, songs that steal energy and mana | 海若, a crowned octopus. While its arms last, wounds are halved; after the ebb comes a double wave |
| 汐見城 | 潮待ちの岩戸 | Sea caves of a storm cult, where the tide decides the way | Tides, thunder, masks and omens | 凪, the priestess of the storm. Thunder strikes every turn, and in the end she dodges whatever comes after the fifth card |
| 黒鉄山城 | 封じ炉 | A sealed forge in which machines work on without a master | Fire, pistons, clockwork that winds up for a double blow | 大鑪, a smith god. No blow bites deep into his armour, until it melts and the bare furnace burns everyone |
| 骸城 | 黄泉下り | A stair to the dead below a fallen castle | Doom, curses that go home with you, the dead who rise again | 無明, who tolls doom, calls the dead back from their graves, buries cards and gets up once more |

- **Finding one**: a star of ill omen that falls on the castle [breaks it open](#stars-of-ill-omen) for whoever takes the place. Otherwise the castle's first story must have been told and someone must govern it. Going down takes any three who are undeployed or stationed there or right beside it, for a descent is no attack. At the start of each turn the chance is 30%, and 15 points more for every turn they stay. The 「！」 then leads to a second story, which costs one action like any other and opens the way for good. A first descent in the same turn is free.
- **The party**: exactly three, from those without a post, in the castle or right beside it. They are the warriors themselves, with their wounds. Whoever walks ahead leads the fights. Between two steps medicine can be used.
- **A step** brings stairs 40%, enemies 30%, a chest, a trap or an event 10% each. After two other things on a floor the next step is always the stairs; the count starts anew on the next floor. These odds are fixed (`CONFIRMED`).
- **Fights** have no retreat. A won one leaves something that heals in 45% of the cases (above ground about 4%). After a defeat the party is back on the map with the usual consequences, and the enemy waits where it was.
- **Chests**: every second one is a monster that has to be beaten first. One thing can be taken: an item, a common relic, or one of three rare cards.
- **Traps and events**: five traps and ten events in each, forty events in all, told by `sites.ts` like the stories above ground. The hint tells what a choice is like, not how it ends. No event comes twice in a campaign.
- **Stairs**: go on, or go home with everything found. The next visit starts at the last staircase. Floors, chests and events are never played again, because all of it is written into `GameState.dungeons` the moment it happens.
- **The lord** waits behind the fifth staircase and can be challenged again after a defeat. The hoard is taken once: a relic that exists nowhere else, or one of three cards of the rarity 極.

## Interface

- Lacquer (dark indigo) carries the screens, washi (ivory) what is read closely, gold marks rank and confirmation, vermilion attack and the end of a turn. Kind, rarity and nation of a card are always written or drawn as well as coloured.
- The main sections open between the resources above and the navigation below, both of which stay in reach. Held sideways, a phone gets a side rail and a battle with the hand beside the field.
- 設定 has music and effects, each with a volume, vibration (only where the browser offers it; iPhone browsers do not) and 動きを控えめに, which follows the system's reduced-motion setting and replaces movement by the plain result. They are stored in `sengoku.settings`, apart from the campaign.
- Music plays in the background: the title, the map (a piece for each of the four nations), battles, battles for a capital or against the lord of a labyrinth, the last battle, each of the four labyrinths, the travelling merchant, victory and defeat. There are no audio files; koto, shamisen, biwa, shakuhachi, fue, bells and drums are synthesised. A map or labyrinth goes on from the section where it was left. Browsers allow sound only after a touch or a key, so it begins with the first one; it pauses while the page is out of sight. In a battle the switches are under 効果, in a labyrinth under ？. iPhones play web audio only while silent mode is off.
- The state never waits for an animation: the engine finishes first, then the events are shown.

## Map

The board is the supplied art: its 60 round spaces, 8 castles and 11 landmarks (waterfall, island tower, ruins, lighthouse, ...) are the territories, joined by its painted roads.
Each landmark has its own guardian and gives its holder a small bonus in every battle (`bonus` in `territories.json`). Every space is defended when a game starts.
Capitals are the upper-left (blue), upper-right (yellow), lower-centre (red) and centre (black) castles; the other four are neutral.
Each nation starts with its capital and four spaces of equal income. Red, blue and yellow lie 8 steps from each other and 4 from the centre castle, with one landmark next door (checked by a test).
A road without a third value in `roads.json` is traced from the art. An entry with one is a straight link, drawn dotted in the game, where the art shows no complete road.

## Content

| Kind | Count | Notes |
| --- | --- | --- |
| 剣術 (red) | 79 | 気刃流 (gathered 剣気), 修羅道 (the leader's blood), 乱刃 (many attacks, wounds), 後の先 (ripostes), 一刀必殺 (heavy blows) |
| 忍術 (blue) | 78 | 毒殺 (poison), 飛刃 (shuriken), 霞渡り (evasion), 罠師 (traps), 身軽 (discarding) |
| 呪術 (yellow) | 80 | 式神使い (familiars), 死相見 (death marks), 霊力注ぎ (mana), 護摩 (curses and spare cards as firewood), 厄神 (curses as weapons) |
| 砲術 (black) | 76 | 釣瓶撃ち (volleys), 一発必中 (powder for one heavy shot), 大筒組 (cannons that go off later), 焙烙火攻め (explosions), 籠城 (rounds held back) |
| 無色 (colourless) | 37 | For every nation: borrowed cards, bribery, dice, delayed energy, a new commander, ... |
| 状態札 / 呪い札 | 7 / 9 | States last for one battle; curses stay in the deck |
| Relics | 101 | 22 of them feed the cards of one nation and turn up only for it. 25 common, 27 uncommon, 18 rare, 5 from the merchant only, 8 treasures from rival capitals, each with a drawback, 14 unique to stories, 4 from the lords of the labyrinths |
| Consumable items | 50 | 38 for every nation and 3 for each nation alone, in seven kinds: medicine, fire and poison, tools of the ninja, charms, things of war, books and letters, energy and mana |
| 極 cards | 20 | Four for each nation and four colourless ones, outside the counts above; only from the lords of the labyrinths |
| Stories | 40 + 44 | 40 at the places of the map; four second stories and forty events in the labyrinths, with twenty traps. Each story and event happens once per campaign |
| Recruits | 51 | Ordinary people, modest but each with a technique of their own: 34 without a nation, 3 of each nation, and 5 spirits who are met, not hired. Spirits ask for a fraction of the salary (`yokaiSalaryPct`) |
| Named warriors | 58 | 7 of red, blue and yellow each, 9 of black, 28 without a nation. Only by capture, apart from those you start with |
| Enemy groups | 62 + 28 | 62 roaming groups in four tiers, one for each stage; 28 retinues that belong to a named warrior. About 90 common enemies with their own moves and habits, soldiers of the nations included |

A stance (構え) lasts for the battle. 放棄 cards leave the deck until the battle ends; tokens vanish and do not count as 放棄.
Every card keeps one effect. `tests/content.test.ts` plays every card, checks counts and rejects duplicates; `tests/styles.test.ts` holds the pools to their styles, plays out each chain of cards with exact numbers, checks that decks may go round without end and what answers them, and sends every style against a lord; `tests/mechanics.test.ts` covers states, enemy habits, stances and relics; `tests/actions.test.ts` covers the actions of a turn and both ways of defending; `tests/development.test.ts` covers development through administration; `tests/deployment.test.ts` covers defence, administration and the undeployed, the fate of administrators and the 備え of the rivals; `tests/roster.test.ts` covers the thirty places, farewells, returning warriors and surplus captives, `tests/recruit.test.ts` the conditions for hiring; `tests/music.test.ts` reads every score, checks the tuning of the instruments and the loudness of each piece; `tests/dungeon.test.ts` covers the labyrinths, every choice of every trap and event included; `tests/items.test.ts` uses every item and covers how they are found, bought, carried and left behind; `tests/campaign.test.ts` covers the rivals, the black nation and the four stages under seven orders of conquest.

## Cards

`cards.ts` holds every card in one list; `school` decides who can find it.

| Where | What it offers |
| --- | --- |
| Start | 11 cards: 殴る ×5, 守る ×4 and two signature cards of the nation (counted above) |
| Won battles | Three cards of the player's nation, choose one |
| First capture of a castle or landmark | The same, plus one colourless card among the choices |
| Merchant | Six cards of the nation, and a separate shelf of three colourless cards with higher prices |
| Stories | Cards of the nation; six of them offer colourless cards instead |
| States (状態札) | Thrown into the piles by enemies, a few by the player's own cards; never saved to the deck |
| Curses (呪い札) | From stories, some treasures and reaper-like enemies. Removed by the merchant or by stories, except 七代祟り |

**Styles (流派).** Every nation has five archetypes, and every one of its regular cards serves at least one. `src/data/styles.ts` lists for each its key cards, support, payoffs and
matching colourless cards, with a text for the player. The foot of a card names its styles, a card on offer tells how many cards the deck already has for them, the deck can be
filtered by them, and 図鑑 explains them. The reasoning, all eight points for each of the twenty and the measurements are in [docs/STYLES.md](docs/STYLES.md).

**Nothing limits a turn by rule**: the discard pile is shuffled in again as often as the draw pile runs dry, and any number of cards can be played. Several sound cards form circles that never end, and finding one is a reward for building a deck. What answers them are enemies (`passive` in `foes.ts`):

| Habit | What it does | Who has it |
| --- | --- | --- |
| 見切り `tempo` | grows with every card from the sixth of a turn on | common foes and elites, one form of the lord under 汐見城 |
| 返し太刀 `counter` | strikes back at every third attack of a turn | swordsmen |
| 障壁 `cap` | no blow does more than so much | iron and stone |
| 刻限 `clock` | counts cards over the turns; at every twelfth the turn ends at once and its blows grow by `clockGrow` | the lord under 骸城, last form |
| 威圧 `beat` | every card used costs the whole party HP; block stands in its way | the last battle |

Some cards stop to ask for cards (`BattleState.choice`); nothing else can be done until `choose` answers, and the question survives a reload.

## Stories, merchant, recruiting, wounds

Stories, merchant and recruiting are separate systems that share only gold, cards, relics and items.

- **Stories** (`sites.ts`): 40 in all, at the castles, landmarks and other notable spaces. A place is marked done the moment it is visited, and this is saved, so reloading, losing or retaking it never repeats the story. Name plates show ？ untold, ！ available, ✓ done. Consequences are applied one at a time from a saved queue; a visit costs one action.
- **Merchant** (`shop.ts`): rolled once in `closeResult`, after a fought and won battle's card reward, never after a defeat, a bloodless capture or the final battle. The saved `shop.next` phase says where play resumes.
- **Consumable items** (`items.ts`, `GameState.items`): a list of their own, never part of the deck and outside the limit of one new card a turn. A battle works on a copy (`BattleState.items`), and what was used is gone whoever wins. Item damage is exactly the number written: no bonus, no 会心, nobody dodges it, only block stands in its way. An item that would do nothing is refused and stays on the belt (`itemRefusal`). Effects are the same kind of data as those of cards; `Runner.consume` works through them and waits when the player has to choose a card.
- **Recruiting** (`strategy.ts`, `data/recruits.ts`): see below. Named warriors who lose their nation settle on neutral land, where they can be met and captured.

- **Wounds** (`WarriorState.hp`): stored on the warrior's own scale. Battles change the maximum (leader skills, relics, doubled enemy HP), so the share is converted on the way in (`hpIntoBattle`) and out (`hpAfterBattle`). `recover` runs once, when a full turn ends. `unitPower` scales with current HP, so the AI rests its wounded too.

Saves from version 3 on are upgraded on load; everybody stationed in a save from before administration existed becomes a defender; what was developed by hand stays; of several administrators in one place the ablest stays, and a roster of more than thirty is asked about, not cut; wounds keep their share when maximum HP changes. Decks from before the nations had their own cards are translated card by card into the player's own school, and cards that have since been taken out are exchanged for their heirs (`HEIRS`).

### Restless land

`conquer` marks every place the player takes from a rival nation in `GameState.unrest`, with the nation it belonged to, how far it has been calmed and how long nobody has been posted. `settleUnrest` runs once at the start of each turn of the player, before the income is counted. A person needs `calmTurns` turns by their 統治, half of that if `homeFaction` is the nation the land was taken from; what has been reached stays when the administrator changes. Restless land costs `unrestCost` gold a turn, gives its defenders no `homeBlock` and is not developed. After `revoltTurns` turns with nobody posted the place becomes neutral, held by one of the groups `ikki1` to `ikki4` of the stage, who never give up without a fight and march more readily than others.
Unrest clings to the land: a place that was let go or has risen is restless again when it is retaken. The player's own four spaces, neutral land and whatever was held in saves from before are never restless.

### Development

`develop` in `strategy.ts` runs once at the start of each turn of the player, before the income of that turn is counted. Every place of the player with an administrator gets one turn added to `GameState.works`, however many govern it; when the count reaches the length of the step, it is cleared and `GameState.built` goes up by one. `worksOf` answers every question about it (step, turns counted, turns left, whether anything moves) for the engine and the screens. **To change the pace** edit `buildTurns` in `config.ts`: one number of turns for each step, and as many steps as there are numbers.

### Recruiting and the thirty places

Ordinary people are marked `recruit` in `warriors.ts`; `home` ties them to a nation, and `recruitsOf` leaves out those of the rivals and all spirits. They cannot be captured. The price is computed from the abilities they join with. Whether somebody is available is derived from the roster and the land each time it is asked, so a death, a farewell or a lost territory needs no bookkeeping and saves hold nothing about it.

**Conditions** are one table, `RECRUIT_RULES`, and are checked in one place, `handOpen`. Each line names the kind of land somebody comes from and the ways to win them; any one way will do, and everything in it has to be met:

```ts
c_shounin:  from('town',  [own('town', 4)], [built('town', 1)]),            // four towns, or one step of development in a town
c_sanzoku:  from('waste', [own(['road', 'waste'], 1), own('wild', 3)], …),  // a place that is both road and waste, and three of mountain or forest
c_souhei:   from('temple', [own('temple', 3)], [all('n11', 'na')], …),      // or these very two places
```

The steps of all places of a kind are added up, so three administrators in three towns bring three steps in five turns, and one alone needs fifteen.

The kinds of land of a territory (`TerritoryDef.grounds`) are listed in `LIKE` in `territories.ts` as the painting shows them. Castles follow from the map; a road is any round space that was neutral at the start. The recruiting screen, its texts, the hints and the messages about newcomers are all generated from the table. `tests/recruit.test.ts` makes sure that everybody for hire has a line, that nobody else has one and that every condition can be met.

**Thirty places** (`CONFIRMED.maxWarriors`): `recruit` refuses when they are taken. Whoever joins in another way, as a captive or in a story, first gets the status `held`, and `admit` takes them in while there is room. If somebody is left waiting, `mustPart` is true: the result cannot be closed, no action taken and no turn ended before `dismiss` has made room, and the UI shows the choice (`ui/parting.tsx`) on the result screen or over the map. Nobody is ever dropped without the player's word. Losses of the same battle are counted first.

**Farewell** (`dismiss`) clears the post. Records of ordinary people and spirits are deleted. A named warrior keeps their one record, becomes a wanderer and is entered in `GameState.exiles` with the turn. `returnExiles` runs once a turn: not before `exileRest` turns have passed, then with a chance that grows with the stage of the campaign, it takes them off that list and hands them to what brings enemies into the game anyway: `arrive` in `ai.ts` if their nation still stands, `settleWanderers` for everyone else. As it is always the same record, there is never a second one.

### Do the choices matter?

`tests/choices.ts` plays whole campaigns with the bot, once as well as it can and then without something or with another plan. Fifteen campaigns with each nation, sixty in a row; a row moves by about five points from one set of campaigns to the next.

| The bot plays | Wins | Turns | Attacks on seats won | Lost after its first capital | Lord of the heavens beaten at the first try |
| --- | --- | --- | --- | --- | --- |
| as well as it can: a seat once about half of its supports are down, the last one once nine people are ready | 70% | 20 | 91% | 18% | 73% |
| ignoring the supports, and the last battle until it comes | 37% | 14 | 69% | 55% | 35% |
| only once nearly all supports are down | 63% | 32 | 87% | 10% | 89% |
| without administrators | 32% | 23 | 82% | 59% | 55% |
| leaving the stars burning | 47% | 21 | 91% | 43% | 49% |
| without taking cards | 33% | 23 | 71% | 51% | 39% |
| without stories | 65% | 20 | 90% | 26% | 66% |
| without the merchant | 63% | 22 | 81% | 16% | 73% |
| without labyrinths | 73% | 21 | 92% | 15% | 71% |
| without buying rice | 70% | 20 | 91% | 18% | 76% |
| without accepting a surrender | 73% | 21 | 91% | 19% | 73% |
| without recruiting | 80% | 24 | 92% | 11% | 98% |
| taking any card on offer | 80% | 21 | 94% | 13% | 77% |
| twenty lands first, then the seats | 48% | 23 | 94% | 12% | 81% |
| without any of these | 3% | 23 | 57% | 94% | 22% |

Haste has a price now: whoever takes the seats as they stand is through six turns sooner and arrives with too few people for the last battle. Stars, administrators and cards decide campaigns; labyrinths are entered in 92% of them. An assault on a seat with all supports standing still succeeds in 69% of the cases against 87% with half of them down, which is less of a difference than intended. Recruiting is worth nothing to the bot, whose captives already fill the ranks and who would rather have the experience in fewer hands. A win against a place of a rival or the open country costs less than a tenth of the party's HP in 62% of the cases.

## Provisional decisions

The design leaves these open. All are placeholders; the numbers are in `PROVISIONAL` in `src/data/config.ts` unless noted.

| Topic | Current placeholder |
| --- | --- |
| Supports of a lord | Each gives 10% HP (`supportBulk`); rice falls at half of the most land the nation ever held, or for 3,600 gold and the usual rise in prices (`ricePrice`) |
| Restless land | 2 turns to calm from 統治 80, 3 from 60, 4 from 40, 5 below (`calmTurns`); 100 gold a turn until then (`unrestCost`); a rising after 5 turns with nobody posted (`revoltTurns`); one more move of the open country for every three risen places, two at most (`risingMoves`) |
| Letting land go | Only restless land, at any time in the player's turn, at no cost; a group of the open country moves in |
| 配置のおまかせ | Opens by itself once after a capital has fallen. The order of needs is in `posting.ts` |
| Salaries that cannot be paid | Income comes first and there are no debts. If it is still not enough, the best paid go without until the rest can be paid (`goWithout`). They keep their posts but refuse to march for that turn, below ground as well; the last battle is not about money |
| Giving up without a fight | Nameless groups on open round spaces next door (`mayYield`), once the player holds 8 places (`yieldLand`) and the best three who are free are 1.5 times as strong (`yieldOdds`) |
| Death | A warrior reduced to 0 HP has a 12% chance to die for good, otherwise survives with 1 HP |
| Captured warriors | Serve the captor; recapturing your own restores them. Applied only if the captor's side wins |
| Warriors of a fallen nation | Wander, then take over neutral spaces (35% per turn each) as guards who can be captured |
| Parties short of three | Filled with generic soldiers |
| Damage | Multipliers of the states, size of the 会心 gauge, and every bonus in `warriors.ts`, `growth.ts` and `relics.ts` |
| Recovery | 20% of maximum HP per full turn for every warrior of every nation, stationed or not (`recoveryPct`) |
| Beaten down but alive | 1 HP |
| Ambitions | Which places, how many of them (three of four), what counts as a duel (places of other nations, not of the open country), what a lord gains (`ambitionForms`, `ambitionBulk`, `ambitionSieges`, `ambitionPicks`) |
| Stars of ill omen | One with each new stage, near the player's land (`starSpread`) |
| Last battle | Enemies and levels in `data/finale.ts`. 「1ターン休む」 passes a turn, as no nation is left to act. The dark takes 3 places, then 6, 12, ... (`darkFirst`, `darkGrowth`). Everybody counts as ready from level 6 and 70% HP (`finaleLevel`, `finaleHp`) |
| Actions | A sortie into undefended land of a rival counts as one; a new capital counts from the next turn on |
| Development | Three steps of five turns each (`buildTurns`), each +200 basic income and +4 block for the defenders. The same pace for every administrator. Losing the place costs one step; the turns counted towards the next one stay |
| Enemies in player battles | 2 times HP; blows grow 6% per level. Tuned with the bot, which reads every card but plans no further than the turn: of 15 campaigns each it wins 10 with red, 11 with blue, 12 with yellow and 9 with black, half of them within 20 turns ([what the choices are worth](#do-the-choices-matter)) |
| Labyrinths | Level of the creatures 4 + 1.4 per floor + 1 for six points of progress, chance of discovery, drops, all contents |
| Drawn-out battles | From battle turn 9, every enemy blow gains 2 more each turn |
| Spoils | Gold after a win, one relic per castle or landmark, three treasures to choose from at a rival capital |
| Defence | Whoever defends a place of the player starts with 6 block (`homeBlock`), more if it is developed or governed. A neighbour with deep wounds is not forced to come. The two beside a rival's guard are of the same level (`garrisonLag` can hold them back) |
| Conditions for hiring | All amounts in `recruits.ts`, and which place counts as what |
| Named warriors let go | Out of sight for 4 turns (`exileRest`), then a 4% chance per turn and stage to come back (`exileChance`) |
| Turning a captive away | Possible instead of letting somebody else go; treated like letting a named warrior go |
| Administration | One seat a place. Its holder adds 5 block times their income talent, and 0.3 for each level (`adminBlock`, `adminBlockPerLevel`). When the place falls, whoever can be captured is with the chance of the battlefield (35%), the others die with that of the beaten (12%, relics help); the rest get away unhurt and are undeployed. The best talent among all stationed decides the income |
| 備え of rivals | All amounts, and the progress at which ordinary places are fortified |
| Landmarks | Which places count, their bonuses and guardians; auto-resolved AI battles ignore the bonuses |
| Rival nations | Do not attack on turn 1. All amounts of the four stages (`campaign.ts`), chances and thresholds of the AI (`config.ts`) |
| Capital bonuses | `CAPITAL_BONUS` in `factions.ts` |
| Ammunition | 3 at the start, 1 loaded each turn, at most 6; four cannons at a time |
| Story notices | 50% per turn for each place with an administrator, at most two at a time |
| Merchant | 30% on the first win, +20 points per further win, never twice in a row; six cards of the nation (one half price), three colourless cards, three items, three relics, one removal |
| Consumable items | Three places on the belt (`itemSlots`), 傷薬 to start with. 40% after a won battle, 10 points less after each find and more after each miss; 25% when vacant land is occupied; prices and rarity in `config.ts`, all amounts in `items.ts` |
| Prices and story gold | Grow by 125% per conquered capital; removal costs more each time |
| Recruits | 37 kinds for each nation, 3 of them from the first day; they join at a level that rises with the campaign; prices also grow by 50% per conquered capital |
| Relics, omens (effects lasting some battles), states, curses | All contents and values |
| Levels | HP per level, the levels at which abilities open, the catch-up bonus, all traits and paths |
| Experience, salaries, incomes, techniques, card list | All values |

## Credits

Symbols: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors (CC BY 3.0). Typefaces: Shippori Mincho B1 and Yuji Boku (SIL Open Font License 1.1).
