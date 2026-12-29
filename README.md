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
npm test           # rule tests, including whole automated campaigns, random play and saves of every older version
npm run e2e        # plays the real UI in Chromium at desktop and phone size (needs a `playwright` install on NODE_PATH; ONLY=tunes,depths runs only those parts)
npm run e2e:offline   # builds, downloads the game in Chromium, takes the server away and plays on (same `playwright`)
npx vite-node tests/balance.ts   # bot win rates over whole campaigns, for tuning
npx vite-node tests/measure.ts foes|first|sites|cards|decks|lords # how hard each fight is, what each card and deck is worth (append a nation to measure only that one)
npx vite-node tests/choices.ts   # do the choices matter: whole campaigns played without something, or with another plan (append rows; N=campaigns per nation, F=one nation, SET='P.deathChance = 0; LORDS[0].bulk = 3' tries other numbers)
npx vite-node tests/last.ts      # the last battle by itself: GATHER=1 F=red FILES=red.json keeps where campaigns stood before it, FILES=red.json,blue.json fights it (STARS=burning stars)
npx vite-node tests/styles.ts    # how every deck style fares from the first weeks to the last battle, lords at one and at three attempts (append styles or nations; N=battles, CELLS=0,4,8)
```

`dist/` is static with relative URLs: put it on any web host. Every push to `main` is tested, built and put on GitHub Pages by `.github/workflows/pages.yml`: <https://nagaihimitsu.github.io/sengoku/>. (Opening `index.html` through `file://` does not work; browsers block modules there.)

## Playing without a connection

「オフラインで遊ぶ」 on the title and in 設定 downloads the whole game (about 8 MB) into the browser; from then on the same address opens without a network. It needs a build served over HTTPS (or localhost), so it is absent from `npm run dev` and from pages inside claude.ai.

- `vite.config.ts` lists every file of a build in `offline.json`; `src/ui/offline.ts` downloads them, checks their sizes and stores the page itself last, so that only whole versions are ever stored.
- `public/sw.js` answers with the stored files. The page is asked for on the network first (4 seconds at most), so whoever is online plays the newest version, which is then downloaded in the background.
- iPhones keep a page on the home screen apart from the same page in Safari, saves included: the download belongs into the one on the home screen, and a campaign moves there through 書き出し・読み込み.
- The icons are drawn by `tools/build_icons.mjs`.

## How to play

1. Choose the red, blue, yellow or black nation. Losing your capital (marked 本拠) ends the game.
2. The round spaces and castles on the map are the territories; the roads between them decide what is adjacent. Tap one for details. Spaces with a pulsing vermilion ring and crossed swords can be attacked. Land that belongs to nobody and has no guard can be occupied from next door for free; the rival nations do the same. A flag instead of swords marks a nameless group that is about to **give up without a fight** (降伏): it comes over by itself when your next turn begins, and costs nothing. You get the land, but no experience and no spoils; whoever wants those attacks first.
   A turn has **two actions** (行動, shown at the top of the map), and one more for every rival capital you have taken. An attack and a descent into a labyrinth cost one each, in any order. Everything else is free, visiting a story included. Unspent actions are lost; they are refilled when your next turn begins.
3. Every warrior is in one of three states, and changing it is free, costs no action and heals nobody:
   - **Defence** (守備): one per territory. When the place is attacked, its defender is always the commander, and **up to two of the defenders of places right beside it** may come to help and nobody else, so it matters who stands next to whom. Nobody fills a gap.
   - **Administration** (内政): one per territory; to change them, take the present one out first. They **develop the place by themselves** (開発: three turns for each of three steps, which bring income, a stronger start in defence and new people for hire), raise the block with which its defenders start a battle, find its story as soon as one step is done, and **they alone change its income**: the talent of a defender counts for nothing there. They never fight for it. If the place falls, with or without a battle, they may be captured or killed.
   - **Undeployed** (待機): only they can be sent on a sortie. The bar at the lower edge of the map shows who they are.

   Development needs no button, no action and no gold: every turn that passes with an administrator in place counts one. Without one it rests, and what has been reached stays for whoever comes next. The panel of the place shows the step, the turns counted and the turns left.

   A territory without a defender falls without a battle, whoever governs it. Rivals and independent groups defend by another rule: every place of theirs has a garrison of its own, up to three people, whom an attack next door neither weakens nor calls. **Whoever of them is struck down is gone for good**, also when you retreat or lose: the next attempt meets only those who are left, and whoever takes a place of yours holds it with the survivors. Its panel also shows its 備え, the block they start with. Who governs a place of a rival cannot be found out.
4. Battle: one to three warriors share one deck; only those you choose go. Cards cost 気力 (energy); tapping a warrior uses their technique for 霊力 (mana), **once in a battle for each of them**. A line at the start hints at what the enemy is about; the label over an enemy shows its next action, and a heavy technique is announced one turn before (「次：…」). Tap the enemy for its habits and full move list. An enemy who leaves the field unbeaten yields no experience and no money, but the choice of cards is the same. From battle turn 9 enemies grow angrier each turn.
   On a phone or tablet, touching a card or a warrior first shows what it does in large type. Then press 「使う」, touch the card again, or push it up and let go; cards with a target go on the glowing enemy or friend. Slide sideways to leaf through the hand.
   The round medallions are **consumable items** (道具), kept apart from the deck, three at most. Use one at any moment of your turn: it costs neither energy nor mana, does not count as a card, and is gone afterwards.
   HP carries over between battles, won or lost. Everyone regains 20% of their maximum when a full turn ends, so rotate your warriors.
5. An enemy at 10 HP or lower can be captured (one attempt per battle turn). Captives join you if you win.
6. Tapping a territory opens a compact panel: its defender with HP and block, its income with the basic amount and the bonus, who governs it, how far it is developed and what has become of its story, all without scrolling. Each of these opens its details in the same panel: where every coin comes from, who would come to help, developing the place, its story. At an enemy place they tell who you will face and how to deal with them. Every battle you win offers one card and some gold, however many you win in a turn. The first capture of a castle or landmark also puts a colourless card on offer, and a rival capital a choice of three treasures, each strong but with a drawback. Other relics come from stories, the merchant and the labyrinths, never from an ordinary battle.
7. The **lord** in a rival capital (大名) is hard to beat from the first turn on, and does not wait for you to grow. Marching straight at a capital is the hard way; every place you take on the road brings cards, relics, people and experience, and makes it easier. Expect to need two or three attempts, one if you play very well. What an attempt gets done **stays done**: the wounds of a lord do not heal while they hold the capital, and a form that was broken is not taken again. The panel of the capital shows how much is left of them. Each rival capital you take makes the next lord harder.
   配置のおまかせ at the lower edge of the map proposes a post for everybody without one, defenders at the borders and administrators behind them. Strike out what you do not like and post the rest at one touch; the best three stay free to march.
   Taking a rival capital gives you all of that nation's land and something of its art for good: red +1 energy, blue +2 cards drawn, yellow +40 mana, each per battle turn (and with yellow every technique strikes all enemies for 12), and black a bombardment of 8 on all enemies at the start of every battle turn.
   The world grows more dangerous in four stages, whichever nation you attack first and whether you attack or wait. The button above the map shows the present stage and how far off the next one is.
   With each new stage a **star of ill omen** (凶星) falls on a castle or landmark, never on yours. Soldiers of the heavens hold the place and no nation goes near it. Take it and the star goes out; if a labyrinth lies below, its door stands open at once. Every star left burning makes the last enemy stronger.
8. A 「！」 over a place of yours means that its administrator has found something, which happens for certain once the place is developed by at least one step: the castle, landmark or pagoda has a story to tell. Tap it to visit: this uses no action, and each place tells its story once.
   Four castles hide more than one story. Leave an administrator there after the first, and one day they may notice a way down: see [Labyrinths](#labyrinths).
9. After a won battle and its rewards, a travelling merchant may appear with cards of your nation, a separate shelf of colourless cards, consumable items, relics and a paid card removal. Items also turn up after won battles, in stories and in vacant land you occupy. With more than fit on the belt, you choose what to leave behind.
10. 募兵 (recruiting) is open from the map and from most windows, but neither during a battle nor while a question waits for its answer. It offers people of your own nation and people without a lord for gold, one of each kind at a time. On the first day only townspeople, foot soldiers and peasants answer; the rest come with **the land you hold and how far it is developed**: towns, castles, roads, barren land, mountains and forests, waters, temples. 条件待ち lists everybody who does not come yet, what it takes, how far you are and where to go next. Nobody who belongs to a rival nation can be hired. Named warriors are never for hire; capture them. Spirits are never for hire either; they join in stories and labyrinths.
11. **Thirty people** can serve you, hired, captured and your own together. 暇を出す in the list of warriors lets anybody go: ordinary people can be hired again while the conditions hold, a named warrior disappears for a while and may come back as an enemy. When a battle brings in more captives than there are places, its result screen asks who has to go (or which captive to turn away) and cannot be left before that.
12. 図鑑 (title screen and 設定) lists every card, relic, item, enemy and term.
13. When the last rival capital has fallen, **you decide what comes next**. Nothing hurries you: the rest of the country can be taken first, down to the last of its 79 places (天下統一), and the map keeps a button that calls the lord of the heavens. The **last battle** (総力戦) is three battles in a row with up to three warriors each, nobody twice, so it is best fought with nine people; the window that asks you counts them. The game proposes the teams and you may change them. A general of the heavens who beats you in the first or second battle waits behind the third and steps in for whoever falls there. A battle you have won stays won, and nobody dies in this one.
    Losing the third battle, or resting a turn so that wounds heal, lets the dark swallow part of your land from the borders inwards: three places the first time, twice as many each time after. When it reaches your capital, the game is lost. Beat the lord of the heavens to win.

14. Won or lost, a campaign ends as a **picture scroll** (天下絵巻) that tells what happened in it. The scrolls stay in the browser and open from the title screen.

**The first three turns come with a guide** (最初の手引き): one sentence at a time beside the thing it is about, nothing locked, and one touch sends it away. It appears by itself only for somebody without a saved campaign; 設定 can ask for it again.

Progress autosaves in the browser; 設定 has a separate manual save, and 書き出し・読み込み takes a campaign out as a file or as text and brings it in again, on another device too. The title screen can bring one in as well.

**A campaign is not lost by accident.** Starting over, or going back to an older record, asks first unless the campaign is also written down as it stands. If the browser does not keep the autosave, the player is told once and 設定 goes on saying so. A save that cannot be read is put aside under a name of its own instead of being written over, and can be taken out as text; every one of them is kept. If that happens to the autosave, 続きから goes on from the beginning of the turn it stopped in. When a step of the game breaks off half-way, it is taken back as a whole and never saved, この一手は進められなかった says so, and play goes on from the step before; a rival whose move breaks off is passed over. When two windows of the browser play the same campaign, the one that has fallen behind says so and writes nothing until it has read the campaign again. If a screen ever fails to draw, 画面を描けなかった leads back to the title with the campaign untouched.

## Structure

| Path | Purpose |
| --- | --- |
| `src/data/` | Warriors, cards, relics, consumable items (`items.ts`), territories, factions, stories of places (`sites.ts`), enemy behaviour (`foes.ts`), who fights beside whom (`encounters.ts`), who lives in which place (`homes.ts`), balance (`config.ts`), generated descriptions |
| `src/data/styles.ts` | The styles (流派): which cards make up each archetype, how it fights, wins and fails ([docs/STYLES.md](docs/STYLES.md)) |
| `src/data/campaign.ts` | The four stages: when they begin, who takes the field, how bold the rivals are, what every creature grows into; and what the lords of the rival nations are made of |
| `src/engine/battle.ts` | Combat rules. Pure state plus an event list the UI animates |
| `src/engine/strategy.ts` | Turns, conquest, economy, progression, rewards |
| `src/engine/save.ts` | Reading and writing a campaign, what each version of a save brought, and the way up from every older one |
| `src/engine/ai.ts` | The world without the player: progress of the campaign, rival nations and what they do with a turn, garrisons, independent groups |
| `src/engine/lords.ts` | The lord at the seat of a rival nation: how strong they are, and what is left of them |
| `src/engine/stars.ts` | Stars of ill omen: where they fall, who holds the place, putting them out |
| `src/engine/finale.ts`, `src/data/finale.ts` | The last battle: when the player calls for it, the three battles, teams, who joins the third, the dark |
| `src/engine/posting.ts` | 配置のおまかせ: a proposal of posts for everybody without one |
| `src/engine/sites.ts` | Stories of places: noticing, visiting, choices, consequences |
| `src/engine/dungeon.ts` | Labyrinths: discovery, the party, steps, chests, stairs, lords, what is remembered |
| `src/data/dungeons/` | The four labyrinths, one file each: floors, groups, traps, events, lord. `tale-kit.ts` has the words their stories are written with |
| `src/engine/shop.ts` | The travelling merchant: arrival, stock, prices, card removal |
| `src/engine/legacy.ts` | The formulas of older saves, used only to upgrade them |
| `src/engine/integrity.ts` | Whether a save that was read can be shown and played on: known ids, complete lists, and a scene for the phase it stopped in. What is wrong with a refused one is said in the console |
| `src/ui/store.ts` | The one live campaign: `commit` saves and redraws after every step, `takeBack` undoes one that broke off, and the places in the browser's storage |
| `src/engine/archive.ts` | A campaign as a piece of text (`TENKA1.` and compressed JSON), and back; whatever cannot be read is turned down |
| `src/data/recruits.ts` | When each ordinary person can be hired: the kinds of land and a table of conditions |
| `src/data/growth.ts` | What each warrior gains with their level: traits, paths, technique, last ability |
| `src/ui/kit.tsx`, `cards.tsx`, `warriors.tsx`, `relics.tsx`, `items.tsx` | Building blocks shared by all screens: buttons, windows, counters, cards, portraits, ability lists, the belt of items |
| `src/engine/annals.ts` | What the scroll is told from: events in order, and what each warrior has done |
| `src/ui/scroll-text.ts`, `scrolls.ts`, `screens/scroll.tsx` | The scroll: its scenes in words, the shelf in the browser, and how it looks |
| `src/ui/guide-steps.ts`, `guide-state.ts`, `guide.tsx` | The guide: its sentences with the moment and place for each, whether it is wanted, and the bubble |
| `src/ui/lord.tsx` | What the screens show of a rival lord |
| `src/ui/heavens.tsx` | What they show of stars, and the news |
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
- **A technique works once in a battle** for each of the player's people (`Unit.techUsed`, `techniqueRefusal` in `battle.ts`), which makes it strong and its moment a decision. Without that, a healer could leave one weak enemy standing and mend everybody before the end, and a battle cost nothing. Enemies use theirs on their second turn and every fourth after that (`enemyTechniqueEvery`): it is what makes them who they are.
- **Mana is the second purse** (100 at the start, 50 a turn), and for cards it is small change: 5 for an ordinary card, 10 for a strong one, 15 to 40 for the few that turn a battle. Four such cards ask for 20 to 30 together, so a hand full of them can be played. 52 cards cost mana, about half of them instead of energy: `mana` in `cards.ts`. Energy costs can be brought down to nothing and mana costs cannot, so no card that a deck goes round with costs mana, except in yellow, which wins it back. [Why](docs/BALANCE.md).
- **Levels** (`growth.ts`): each gives a little maximum HP without healing. Named warriors start with a trait, which grows stronger at 3, choose one of two paths at 5, improve their technique at 7 and gain a last ability at 10. Recruits stop at 7 with two steps. Whoever is behind the nation's best gains 20% more experience per missing level, at most double, so late recruits catch up and a rotating party loses little.

## Campaign

`campaign.ts` is one table for everything that changes with time. `GameState.progress` drives it: one point a turn, and one for every four spaces the four nations together have added to what they held at the start. It never falls, and no rule asks which nation has fallen or how many have.

| Stage | From | Rivals | Open country |
| --- | --- | --- | --- |
| 壱 群雄割拠 | 0 | Foot soldiers and ordinary warriors, two generals | 子狐, 子河童, 小鬼, 山犬, 鎌鼬, 塗壁, ... |
| 弐 戦火拡大 | 6 | Specialists of the nation, four generals | 妖狐, 大河童, 赤鬼, 狼, ... with status effects and formations |
| 参 妖魔跳梁 | 13 | Elites who disrupt cards, six generals | 白狐, 黒河童, 獄卒鬼, 千疋狼, ... |
| 肆 天下争乱 | 21 | Legends of the nation, all generals, two sieges a turn | 天狐, 地獄河童, 大嶽丸, 八岐ノ大蛇, ... |

- **No jumps**: generals arrive one a turn, two soldiers a turn are replaced, and the groups of the open country grow up one by one. Levels rise by one for four points of progress, up to 12 for people without a name.
- **Ways of fighting** (`phases` in `foes.ts`): red cuts back after every third attack card, blue calls shadow clones and spoils the hand, yellow summons, curses and hides behind a barrier, black fires on everyone every turn and calls gunners. Changing form shakes off 弱体, 破れ, 気絶, 封印 and 惑い; poison, wounds, death marks and traps stay. What a blow has left over goes on into the new form but never beyond it, so no form can be skipped. Forms begin at 75%, 50% and 25% HP.
- **Lords** (`lords.ts`, `LORDS` in `campaign.ts`): the stages do not touch them. How strong a lord is depends only on whether it is the first, second or third the player goes against:

  | Lord | Level | HP | Later forms | Bodyguards of stage | Block at the start |
  | --- | --- | --- | --- | --- | --- |
  | First | 7 | 2.9 times their own | 2 | 参 | 60 |
  | Second | 8 | 3.35 times | 3 | 参 | 34 |
  | Third | 8 | 6 times | 3 | 肆 | 46 |

  A lord who holds the seat is left out of the healing at the end of a turn (`recover`) and learns nothing from being attacked, so every attempt goes on where the last one ended; the bodyguards are fresh each time. A battle that begins below the HP of a form begins in that form. A seat that has gone to another nation is a castle like any other.
- **No standing still**: a foe with several forms that has lost a round to a stun cannot be stunned in the next (`steady` in `battle.ts`, shown as 不屈). Without that, a deck of stuns could hold a lord still for a whole battle.
- **The black nation** holds the centre castle and is about one step ahead as a rival (`EDGE`): two levels, one more general, one more recruit a turn, and bodyguards of the next stage beside its lord. `EDGE_AGAINST` evens out the four nations: for whoever leads yellow rivals are two levels higher; the HP of the lords is 25% less against blue and 5% less against yellow. Red and black fight without help on the map.

### Who lives in which place

The 38 places of the open country that belong to nobody, are no landmark and have no famous warrior have people of their own (`src/data/homes.ts`). Each has six groups for every stage: two easy, two usual, two hard, chosen for its ground, its neighbours and the stories told there.

- **Drawn once**: a place is easy, usual or hard for the whole campaign (`hardness`, by `bandOdds`: 25, 50 and 25 %). `wildBand` draws one of the groups of that difficulty, preferring a party that is not on the map yet. A new campaign draws anew.
- **Its difficulty stays**: a hard group is followed by a hard one of the next stage, an easy one by an easy one. Newcomers on land that has fallen empty are as hard as the place was.
- **It stays**: a group is not drawn again while the campaign lasts. It changes only when it grows with the world (then into a group of the same place; whoever is missing stays missing), or when the land has fallen empty and somebody new moves in.
- **Later stages are other creatures**, not the same with more HP. Some groups of stages 2 to 4 roam a whole stretch of country and are shared by its places (`ROAMERS`).
- **To add a group**, write a line `b(name, foes, tip)` into the list of the place, the stage and the difficulty. Saved games remember the name. `tests/regions.test.ts` checks the rest.
- Everything else is as before: nations, castles, landmarks, famous warriors and their retinues, stars, stories. Such land, once it is empty, takes whoever suits its ground (`encounters.ts`).

### Stars of ill omen

`fallStar` runs whenever a new stage begins, so three fall in a campaign. The first looks for a castle near the player whose labyrinth nobody has found, the others for any castle or landmark near by. Whoever was there is gone, the place becomes neutral and is held by the group `hoshi2`, `hoshi3` or `hoshi4` of the stage. No nation attacks it and its soldiers never march. Taking the place puts the star out (`putOut`) and opens the labyrinth below without the story that usually leads there. A story of the castle that has not been told yet is still there to be told.

### The last battle

Taking the last seat only opens the question (`bossSelect` with no `finale`): `uniteFirst` goes back to the map (`GameState.uniting`), `openFinale` calls the lord of the heavens, then or on any later turn. The other nations are gone, so nothing presses; `united` is true once every place belongs to the player, which is told and written into the scroll.

`GameState.finale` holds the three teams, which battle is next, which are won, who has joined the third and how many nights have passed, and it is saved after each battle, so the game can be put down in between. `RANKS` lists the enemies of the three. The lord of the heavens takes one form beyond the first and one more for every star that still burns, with 15% more HP for each (`starBulk`). `finaleAgainst` evens out the nations: black decks empty themselves early and suffer most from long battles, blue ones the least. No stars fall, nobody gives up and nobody wanders while it lasts.

## The other nations

- **Soldiers**: a rival raises 2 to 4 people a turn, whatever its purse, and more when hardly anyone is left; money is a matter for the player alone.
- **Land**: rivals staff what they hold, occupy vacant land next door for free, then weigh every neighbour by the chance to win and the worth of the place. They do not march without a fair chance, but a rival that has sat still for three turns marches at worse odds. They do not take each other's capitals: each lord stays for the player.
- **Mercy**: the guarded places of the player are attacked at most once a turn by all rivals together (twice in the last stage), one more for every eight places the player holds (`landPerSiege`), and in the first two stages the next turn is quiet.
- **備え of their places**: capitals, castles and landmarks always have a defensive bonus, which grows with each of the four stages (`FORTS` in `campaign.ts`: 7 to 16 block for a castle, 5 to 14 for a landmark; that of a capital belongs to its lord, see `LORDS`). Ordinary places of a rival nation start without one and are fortified one after the other as the war goes on (`FORTIFIED`), always more weakly than a castle or landmark. Independent groups build nothing in the open country. The bonus counts in battles of the player.
- **A turn of a rival**: after the vacant land it does one of three things. It *attacks* (with the chance `boldness` of the stage, or whenever it has sat still for three turns), or it *takes a general into service*, one of ten of its own that nobody has met (`FAMED` in `warriors.ts`), or it *rests*. What cannot be done gives way to something that can.
- **After a rest** (`GameState.rested`) everybody of that nation has 20 more block (`restBlock`) in its next battle with the player, for the first exchange only, and its next turn has to be an attack on some place next door. Against anyone but the player that march goes through without being fought out; the seats of other rivals stay out of reach.
- **Turncoats**: whoever attacks a place has a chance of 20 % (`winOverChance`), won or lost, to take a general who stands there into its own service. The player's people and the lords do not go over.
- **Garrisons**: the two beside a guard (role `escort`) are people like everyone else. They come with the guard when a place is settled and are trained as the war goes on, but nobody replaces the fallen (`foundGarrison`, `train`, `closeRanks`). Vacant land a rival walks into gets one guard.
- **War among the others** decides who holds the land and nothing else. Nobody is wounded or killed, so waiting does not wear a rival down.
- **Independent groups** share one action a turn. They go for the player's places in reach first, the unguarded and weakly held before the strong, and turn on a rival only when none is in reach. A group driven out settles on vacant land later.

## Labyrinths

Under four of the neutral castles lies a labyrinth of five floors. They are optional: nothing in the campaign needs them. `dungeon.ts` holds the rules, everything else is data. Battles, stories, wounds, cards, relics and items are those of the rest of the game.

| Castle | Labyrinth | What it is | Traps and dangers | Lord |
| --- | --- | --- | --- | --- |
| 蒼海城 | 沈み宮 | A drowned palace whose guards never left their posts | Water, poison, songs that steal energy and mana | 海若, a crowned octopus. While its arms last, wounds are halved; after the ebb comes a double wave |
| 汐見城 | 潮待ちの岩戸 | Sea caves of a storm cult, where the tide decides the way | Tides, thunder, masks and omens | 凪, the priestess of the storm. Thunder strikes every turn, and in the end she dodges whatever comes after the fifth card |
| 黒鉄山城 | 封じ炉 | A sealed forge in which machines work on without a master | Fire, pistons, clockwork that winds up for a double blow | 大鑪, a smith god. No blow bites deep into his armour, until it melts and the bare furnace burns everyone |
| 骸城 | 黄泉下り | A stair to the dead below a fallen castle | Doom, curses that go home with you, the dead who rise again | 無明, who tolls doom, calls the dead back from their graves, buries cards and gets up once more |

- **Finding one**: a star of ill omen that falls on the castle [breaks it open](#stars-of-ill-omen) for whoever takes the place. Otherwise the castle's first story must have been told and someone must govern it. Going down takes one to three of those who are undeployed or stationed there or right beside it, for a descent is no attack. At the start of each turn the chance is 30%, and 15 points more for every turn they stay. The 「！」 then leads to a second story, which is free like any other and opens the way for good. A descent costs one action; only the one right after the attack that put out a star is free.
- **The party**: one to three, from those without a post, in the castle or right beside it. They are the warriors themselves, with their wounds. Whoever walks ahead leads the fights. Between two steps medicine can be used.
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
| 忍術 (blue) | 79 | 毒殺 (poison), 飛刃 (shuriken), 霞渡り (evasion), 罠師 (traps), 身軽 (discarding) |
| 呪術 (yellow) | 79 | 式神使い (familiars), 死相見 (death marks), 霊力注ぎ (mana), 護摩 (curses and spare cards as firewood), 厄神 (curses as weapons) |
| 砲術 (black) | 78 | 釣瓶撃ち (volleys), 一発必中 (powder for one heavy shot), 大筒組 (cannons that go off later), 焙烙火攻め (explosions), 籠城 (rounds held back) |
| 無色 (colourless) | 37 | For every nation: borrowed cards, bribery, dice, delayed energy, ... |
| 状態札 / 呪い札 | 7 / 9 | States last for one battle; curses stay in the deck |
| Relics | 101 | 22 of them feed the cards of one nation and turn up only for it. 25 common, 27 uncommon, 18 rare, 5 from the merchant only, 8 treasures from rival capitals, each with a drawback, 14 unique to stories, 4 from the lords of the labyrinths |
| Consumable items | 50 | 38 for every nation and 3 for each nation alone, in seven kinds: medicine, fire and poison, tools of the ninja, charms, things of war, books and letters, energy and mana |
| 極 cards | 20 | Four for each nation and four colourless ones, outside the counts above; only from the lords of the labyrinths |
| Stories | 40 + 44 | 40 at the places of the map; four second stories and forty events in the labyrinths, with twenty traps. Each story and event happens once per campaign |
| Recruits | 51 | Ordinary people, modest but each with a technique of their own: 34 without a nation, 3 of each nation, and 5 spirits who are met, not hired. Spirits ask for a fraction of the salary (`yokaiSalaryPct`) |
| Named warriors | 58 | 7 of red, blue and yellow each, 9 of black, 28 without a nation. Only by capture, apart from those you start with |
| Enemy groups | 622 + 62 + 28 | 622 at home in the 38 free places of the open country ([how](#who-lives-in-which-place)); 62 that turn up on any other ground, in four tiers, one for each stage; 28 retinues that belong to a named warrior. About 90 common enemies with their own moves and habits, soldiers of the nations included |

A stance (構え) lasts for the battle. 放棄 cards leave the deck until the battle ends; tokens vanish and do not count as 放棄.
Every card keeps one effect. `tests/content.test.ts` plays every card, checks counts and rejects duplicates; `tests/styles.test.ts` holds the pools to their styles, plays out each chain of cards with exact numbers, checks that decks may go round without end and what answers them; `tests/siege.test.ts` sends every style against a lord, up to three times; `tests/lords.test.ts` covers the lords and what stays of an attempt, `tests/heavens.test.ts` the stars, the choice after the last seat and the last battle, `tests/scroll.test.ts` the scroll; `tests/mechanics.test.ts` covers states, enemy habits, stances and relics; `tests/actions.test.ts` covers the actions of a turn and both ways of defending; `tests/development.test.ts` covers development through administration; `tests/deployment.test.ts` covers defence, administration and the undeployed, the fate of administrators and the 備え of the rivals; `tests/roster.test.ts` covers the thirty places, farewells, returning warriors and surplus captives, `tests/recruit.test.ts` the conditions for hiring; `tests/music.test.ts` reads every score, checks the tuning of the instruments and the loudness of each piece; `tests/dungeon.test.ts` covers the labyrinths, every choice of every trap and event included; `tests/items.test.ts` uses every item and covers how they are found, bought, carried and left behind; `tests/campaign.test.ts` covers the rivals, the black nation and the four stages under seven orders of conquest.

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

**Enemies with a character of their own.** They need not play by the rules of the player's people. Each shows by its look what it is about (`ui/art.ts`, `data/signs.ts`), can be beaten by force as well, and is easier for whoever has understood it:

| Who | What is peculiar |
| --- | --- |
| 子河童 `dish` | The water in the dish halves every blow. A turn in which nobody was struck is answered with a bow, and the water is gone for good: they lose a move and stand open. A blow of 20 spills it as well. Cards, items and techniques that wound are blows; poison and familiars are not |
| 鎌鼬 `cutting` | One weasel with two sickles: a single heavy blow that leaves a wound open, twice in a row, then it rides the wind and dodges |
| 鬼火 `kindle` | Burns those right beside it when it falls, so that three can go out together |
| 鬼 | No trick at all: tougher than people, harder blows, a head taller, and fewer of them |
| 塗壁 | Piles up block and halves the wounds of those behind it (`guardian`) |
| 骸兵 `bones` | Falls into a heap and gets up two rounds later (`bonesRest`) with half its HP, then a quarter. Whoever has all of them down at once has won. Felling the same one again gives nothing more |
| 雪ん子 `swell` | Rolls a snowball that comes down in the third round: 150 damage to everybody, block does not count, the same at every level (`flat`). With a chance of 10 % the first push makes it as big as it gets, a round early. Beat, stun or seal the child in time, or dodge. It takes one place and always comes with two others |
| 土蜘蛛 `web` | Every hand comes with its dearest cards tied up (`HandCard.web`), one for each spider; an attack card cuts one thread, and one attack is always left free |
| のっぺらぼう `veil` | Its next move is shown as ？, but the three of them always come in the same order |
| 八岐ノ大蛇 `heads` | Bites once with every head (`each: 'head'`), and an eighth of its HP lost is a head lost for good (`Unit.heads`): to attack is to defend. The drawing shows the heads that are left |
| がしゃどくろ `grip` | Its hands close round two of the party (`Unit.held`). Whoever is held has no unique technique and is pressed every other round, until one energy (`gripCost`, `breakFree`) or its fall sets them free. A dodge keeps them out of its reach |
| 天狐 `march` | A wedding procession: the whole side strikes nobody for two rounds, unless one of them is wounded or cursed; then all of them strike at once. Every round in peace lights three more tails (`marchTails`), and its foxfire comes once for every tail (`each: 'tail'`) |

Every enemy begins with the move it is about (`opening` in `foes.ts`), so that nobody falls before having shown it.

Some cards stop to ask for cards (`BattleState.choice`); nothing else can be done until `choose` answers, and the question survives a reload.

## Stories, merchant, recruiting, wounds

Stories, merchant and recruiting are separate systems that share only gold, cards, relics and items.

- **Stories** (`sites.ts`): 40 in all, at the castles, landmarks and other notable spaces. A place is marked done the moment it is visited, and this is saved, so reloading, losing or retaking it never repeats the story. Name plates show ？ untold, ！ available, ✓ done. Consequences are applied one at a time from a saved queue; a visit costs one action.
- **Merchant** (`shop.ts`): rolled once in `closeResult`, after a fought and won battle's card reward, never after a defeat, a bloodless capture or the final battle. The saved `shop.next` phase says where play resumes.
- **Consumable items** (`items.ts`, `GameState.items`): a list of their own, never part of the deck. A battle works on a copy (`BattleState.items`), and what was used is gone whoever wins. Item damage is exactly the number written: no bonus, no 会心, nobody dodges it, only block stands in its way. An item that would do nothing is refused and stays on the belt (`itemRefusal`). Effects are the same kind of data as those of cards; `Runner.consume` works through them and waits when the player has to choose a card.
- **Recruiting** (`strategy.ts`, `data/recruits.ts`): see below. Named warriors who lose their nation settle on neutral land, where they can be met and captured.

- **Wounds** (`WarriorState.hp`): stored on the warrior's own scale. Battles change the maximum (leader skills, relics, doubled enemy HP), so the share is converted on the way in (`hpIntoBattle`) and out (`hpAfterBattle`). `recover` runs once, when a full turn ends. `unitPower` scales with current HP, so the AI rests its wounded too.
- **Words**: ターン is a round of the nations, 合 a round of a battle and 番 one side's half of it. The forms of a lord are 形相; 構え is only a kind of card. 待機 is a warrior free to march, 役目なし the filter for everybody without a post, wounded and unpaid ones included.
- **The scroll** (`GameState.annals`, `deeds`): the engine notes events with the turn, the place, the people and the last blow; `scenesOf` puts them into words. A finished campaign is rolled up into a small record of its own (`Scroll`), so the shelf survives changes to the save format. It holds the newest twenty.

Saves from version 3 on are upgraded on load (the present version is 25); restless land, ambitions, marks and keepsakes of version 19 and before are dropped; a campaign from before the scroll begins it with the seats already taken; everybody stationed in a save from before administration existed becomes a defender; what was developed by hand stays; of several administrators in one place the ablest stays, and a roster of more than thirty is asked about, not cut; wounds keep their share when maximum HP changes. Decks from before the nations had their own cards are translated card by card into the player's own school, and cards that have since been taken out are exchanged for their heirs (`HEIRS`, `HEIRS_21`).

**Whoever changes the shape of `GameState`** raises `SAVE_VERSION`, adds a line to its history and a step to `deserialize`, and puts a save of the version before into `tests/old-saves.json` (gzip in base64, one real save for each version from 3 on). `tests/saves.test.ts` reads and plays on all of them, and presses whatever can be pressed (`tests/anyone.ts`) in thousands of random steps: after every one the campaign has to be sound, readable, and go on exactly the same from its save. A new check in `integrity.ts` belongs there only if the game would stumble without it, because a check too many takes a sound campaign away from the player.

### Giving up without a fight

`takeYields` runs once at the start of each turn of the player. Whoever gives up are nameless groups on open ground (`mayYield`) next door to a nation of at least `yieldLand` places, against which the best three who are free are `yieldOdds` times as strong; one group for every `yieldLand` places the nation holds, the weakest first. `dueToYield` tells the map who will be next. Castles, landmarks, other nations and named warriors never do.

### Development

`develop` in `strategy.ts` runs once at the start of each turn of the player, before the income of that turn is counted. Every place of the player with an administrator gets one turn added to `GameState.works`, however many govern it; when the count reaches the length of the step, it is cleared and `GameState.built` goes up by one. `worksOf` answers every question about it (step, turns counted, turns left, whether anything moves) for the engine and the screens. **To change the pace** edit `buildTurns` in `config.ts`: one number of turns for each step, and as many steps as there are numbers.

### Recruiting and the thirty places

Ordinary people are marked `recruit` in `warriors.ts`; `home` ties them to a nation, and `recruitsOf` leaves out those of the rivals and all spirits. They cannot be captured. The price is computed from the abilities they join with. Whether somebody is available is derived from the roster and the land each time it is asked, so a death, a farewell or a lost territory needs no bookkeeping and saves hold nothing about it. Hiring works in the middle of a battle too; it is paid from what is at hand there (`goldAtHand`), so the same gold is never spent on a hire and on a card.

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

`tests/choices.ts` plays whole campaigns with the bot, once as well as it can and then without something or with another plan. The bot counts every blow in advance and never forgets a wound, so read it as a careful player, not as an average one. Ten campaigns with each nation, forty in a row (sixty without any land, a hundred with twenty places); a row moves by about six points from one set of campaigns to the next, single lords by more.

**What land is worth.** The bot looks for the nearest rival capital once it holds so many places. The three columns of a lord are the share that falls at the first attempt, at the second or third, and later (what is missing never fell). Measured in December 2026 on many more campaigns than the rest of this section; the record is in [docs/BALANCE.md](docs/BALANCE.md).

| Places held before the first assault | Campaigns | Wins | Turns | First lord | Second lord | Third lord | Lost after its first capital | People dead |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| none: straight at the capital | 1,280 | 68% | 25 | 0 / 6 / 74 | 62 / 33 / 4 | 65 / 33 / 2 | 14% | 8.0 |
| 10 | 160 | 72% | 24 | 1 / 8 / 75 | 63 / 28 / 7 | 69 / 29 / 2 | 14% | 7.1 |
| 20 | 800 | 82% | 20 | 28 / 55 / 13 | 37 / 51 / 12 | 58 / 41 / 1 | 11% | 4.4 |
| 30 | 160 | 95% | 21 | 77 / 21 / 1 | 66 / 32 / 3 | 79 / 21 / 0 | 1% | 3.0 |
| 45 | 160 | 96% | 24 | 100 / 0 / 0 | 98 / 2 / 0 | 100 / 0 / 0 | 0% | 2.4 |

This is the shape that was asked for: marching straight at a capital is the hardest way through the game, nearly twice as many people die on it and the first lord takes six attempts; twenty places make a lord a matter of one to three attempts, and whoever conquers the country first has the upper hand. The straight march still wins more often than intended (63 % was the goal), because a lord's wounds stay and land comes in while it keeps trying.

## Provisional decisions

The design leaves these open. All are placeholders; the numbers are in `PROVISIONAL` in `src/data/config.ts` unless noted.

| Topic | Current placeholder |
| --- | --- |
| Lords | Their level, HP, forms, bodyguards and block (`LORDS`), and that their wounds never heal while they hold the seat |
| 配置のおまかせ | The order of needs is in `posting.ts` |
| Salaries that cannot be paid | Income comes first and there are no debts. If it is still not enough, the best paid go without until the rest can be paid (`goWithout`). They keep their posts but refuse to march for that turn, below ground as well; the last battle is not about money: nobody refuses, and nothing is reported |
| Giving up without a fight | From 8 places on (`yieldLand`), and one group a turn for every 8; the best three who are free have to be 1.5 times as strong (`yieldOdds`) |
| Death | A warrior of the player reduced to 0 HP has a 12% chance to die for good, otherwise survives with 1 HP. An enemy who is struck down is dead |
| Captured warriors | Serve the captor; recapturing your own restores them. Applied only if the captor's side wins |
| Warriors of a fallen nation | Wander, then take over neutral spaces (35% per turn each) as guards who can be captured |
| Parties short of three | Filled with generic soldiers |
| Damage | Multipliers of the states, size of the 会心 gauge, and every bonus in `warriors.ts`, `growth.ts` and `relics.ts` |
| Recovery | 20% of maximum HP per full turn for every warrior of every nation, stationed or not (`recoveryPct`). The player's people regain 50% if the turn ended with one action unspent and 100% with two or more (`idleRecoveryPct`); not during the last battle, which knows no actions |
| Beaten down but alive | 1 HP |
| Stars of ill omen | One with each new stage, near the player's land (`starSpread`) |
| Last battle | Enemies and levels in `data/finale.ts`. 「1ターン休む」 passes a turn, as no nation is left to act. The dark takes 3 places, then 6, 12, ... (`darkFirst`, `darkGrowth`). Everybody counts as ready from level 6 and 70% HP (`finaleLevel`, `finaleHp`) |
| Actions | A sortie into undefended land of a rival counts as one; a new capital counts from the next turn on |
| Development | Three steps of five turns each (`buildTurns`), each +200 basic income and +4 block for the defenders. The same pace for every administrator. Losing the place costs one step; the turns counted towards the next one stay |
| Enemies in player battles | 1.85 times HP; blows grow 4% per level. Tuned with the bot, which reads every card but plans no further than the turn: it wins two campaigns in three when it marches straight at the capitals and nine in ten when it takes thirty places first ([what the choices are worth](#do-the-choices-matter)) |
| Labyrinths | Level of the creatures 4 + 1.4 per floor + 1 for six points of progress, chance of discovery, drops, all contents |
| Drawn-out battles | From battle turn 9, every enemy blow gains 2 more each turn |
| Spoils | Gold after a win, one of three cards for every battle that is won, three treasures to choose from at a rival capital. No other battle on the map yields a relic |
| Defence | Whoever defends a place of the player starts with 12 block (`homeBlock`), more if it is developed or governed. Nobody is forced to come. The two beside a rival's guard are of the same level (`garrisonLag` can hold them back) |
| Conditions for hiring | All amounts in `recruits.ts`, and which place counts as what |
| Named warriors let go | Out of sight for 4 turns (`exileRest`), then a 4% chance per turn and stage to come back (`exileChance`) |
| Turning a captive away | Possible instead of letting somebody else go; treated like letting a named warrior go |
| Administration | One seat a place. Its holder adds 5 block times their income talent, and 0.3 for each level (`adminBlock`, `adminBlockPerLevel`). When the place falls, whoever can be captured is with the chance of the battlefield (35%), the others die with that of the beaten (12%, relics help); the rest get away unhurt and are undeployed. The best talent among all stationed decides the income |
| 備え of rivals | All amounts, and the progress at which ordinary places are fortified |
| Landmarks | Which places count, their bonuses and guardians; auto-resolved AI battles ignore the bonuses |
| Rival nations | Do not attack on turn 1. All amounts of the four stages (`campaign.ts`), chances and thresholds of the AI (`config.ts`) |
| Capital bonuses | `CAPITAL_BONUS` in `factions.ts` |
| Ammunition | 3 at the start, 1 loaded each turn, at most 6; four cannons at a time |
| Stories | Found for certain when a place with an administrator has been developed by one step (three turns) |
| Merchant | 30% on the first win, +20 points per further win, never twice in a row; six cards of the nation (one half price), three colourless cards, three items, three relics, one removal |
| Consumable items | Three places on the belt (`itemSlots`), 傷薬 to start with. 40% after a won battle, 10 points less after each find and more after each miss; 25% when vacant land is occupied; prices and rarity in `config.ts`, all amounts in `items.ts` |
| Prices and story gold | Grow by 125% per conquered capital; removal costs more each time |
| Recruits | 37 kinds for each nation, 3 of them from the first day; they join at a level that rises with the campaign; prices also grow by 50% per conquered capital |
| Relics, omens (effects lasting some battles), states, curses | All contents and values |
| Levels | HP per level, the levels at which abilities open, the catch-up bonus, all traits and paths |
| Experience, salaries, incomes, techniques, card list | All values |

## Credits

Symbols: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors (CC BY 3.0). Typefaces: Shippori Mincho B1 and Yuji Boku (SIL Open Font License 1.1).
