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
npm run e2e        # plays the real UI in Chromium at desktop and phone size (needs a `playwright` install on NODE_PATH)
npx vite-node tests/balance.ts   # bot win rates over whole campaigns, for tuning
npx vite-node tests/measure.ts foes|sites|cards|decks|lords   # how hard each fight is, what each card and deck style is worth (append a nation to measure only that one)
```

`dist/` is static with relative URLs: put it on any web host. (Opening `index.html` through `file://` does not work; browsers block modules there.)

## How to play

1. Choose the red, blue, yellow or black nation. Losing your capital (marked 本拠) ends the game.
2. The round spaces and castles on the map are the territories; the roads between them decide what is adjacent. Tap one for details. Spaces with a pulsing vermilion ring and crossed swords can be attacked, **once per turn**. Land that belongs to nobody and has no guard can be occupied from next door **without using the turn**; the rival nations do the same.
3. Station one warrior per territory. They change its income and lead its defence, and may join an attack on a place next door; whoever returns takes up the post again. A territory without a warrior standing on it falls without a battle. The bar at the lower edge of the map shows who has no post.
4. Battle: three warriors share one deck. Cards cost 気力 (energy); tapping a warrior uses their technique for 霊力 (mana). The label over an enemy shows its next action; tap the enemy for its habits and full move list. From battle turn 9 enemies grow angrier each turn.
   On a phone or tablet, touching a card or a warrior first shows what it does in large type. Then press 「使う」, touch the card again, or push it up and let go; cards with a target go on the glowing enemy or friend. Slide sideways to leaf through the hand.
   The round medallions are **consumable items** (道具), kept apart from the deck, three at most. Use one at any moment of your turn: it costs neither energy nor mana, does not count as a card, and is gone afterwards.
   HP carries over between battles, won or lost. Everyone regains 20% of their maximum when a full turn ends, so rotate your warriors.
5. An enemy at 10 HP or lower can be captured (one attempt per battle turn). Captives join you if you win.
6. The territory panel shows who you will face and how to deal with them. Winning offers one card and some gold. The first capture of a castle or landmark also yields a relic, and a rival capital a choice of three treasures, each strong but with a drawback. Battles and stories together give at most one new card per full turn; cards bought from the merchant are separate.
7. Taking a rival capital gives you all of that nation's land and something of its art for good: red +1 energy, blue +2 cards drawn, yellow +40 mana, each per battle turn, and black a bombardment of 8 on all enemies at the start of every battle turn.
   The world grows more dangerous in four stages, whichever nation you attack first and whether you attack or wait. The button above the map shows the present stage and how far off the next one is.
8. A 「！」 over one of your stationed warriors means their castle, landmark or pagoda has a story to tell. Tap the warrior to visit: this uses the turn, and each place tells its story once.
9. After a won battle and its rewards, a travelling merchant may appear with cards of your nation, a separate shelf of colourless cards, consumable items, relics and a paid card removal. Items also turn up after won battles, in stories and in vacant land you occupy. With more than fit on the belt, you choose what to leave behind.
10. 募兵 (recruiting) is open from every screen. It offers people of your own nation and people without a lord for gold, one of each kind at a time. Nobody who belongs to a rival nation can be hired. Named warriors are never for hire; capture them.
11. 図鑑 (title screen and 設定) lists every card, relic, item, enemy and term.
12. After all three rival capitals fall, defeat the invader from the heavens to win.

Progress autosaves in the browser; 設定 has a separate manual save.

## Structure

| Path | Purpose |
| --- | --- |
| `src/data/` | Warriors, cards, relics, consumable items (`items.ts`), territories, factions, stories of places (`sites.ts`), enemy behaviour (`foes.ts`), who fights beside whom (`encounters.ts`), balance (`config.ts`), generated descriptions |
| `src/data/campaign.ts` | The four stages: when they begin, who takes the field, how bold the rivals are, what every creature grows into |
| `src/engine/battle.ts` | Combat rules. Pure state plus an event list the UI animates |
| `src/engine/strategy.ts` | Turns, conquest, economy, progression, rewards, saves |
| `src/engine/ai.ts` | The world without the player: progress of the campaign, rival nations, independent groups |
| `src/engine/sites.ts` | Stories of places: noticing, visiting, choices, consequences |
| `src/engine/shop.ts` | The travelling merchant: arrival, stock, prices, card removal |
| `src/engine/legacy.ts` | The formulas of older saves, used only to upgrade them |
| `src/data/growth.ts` | What each warrior gains with their level: traits, paths, technique, last ability |
| `src/ui/kit.tsx`, `cards.tsx`, `warriors.tsx`, `relics.tsx`, `items.tsx` | Building blocks shared by all screens: buttons, windows, counters, cards, portraits, ability lists, the belt of items |
| `src/ui/screens/` | One file per screen; `battle.tsx`, `hand.tsx` and `map.tsx` stand beside them |
| `src/ui/styles/` | The design system: `tokens.css` holds colours, type and speeds, the others follow the same split as the components |
| `src/ui/art.ts`, `pictures.ts`, `item-art.ts` | Characters, scenes, card and item art drawn from data |
| `src/ui/sfx.ts`, `settings.ts` | Synthesised sounds, vibration, and the player's preferences |
| `tools/build_brush.py` | Cuts the brush typeface down to the characters it writes. Extend `TEXT` there when a banner needs a new one |
| `tools/build_map.py` | Traces the painted roads and prepares the castle recolours from `assets-src/map.png` (`npm run map`; needs numpy, scipy, pillow) |

**Add a warrior**: append one `w(...)` entry in `src/data/warriors.ts`. Use `hire(...)` for an ordinary person who can be recruited. **Add a card**: append one entry in `src/data/cards.ts`. **Add a relic**: `relics.ts`. **Add a consumable item**: one entry in `items.ts` and one drawing in `ui/item-art.ts`; the text comes from the effects. **Add a story**: `sites.ts`. **Add an enemy**: `foes.ts` for its moves, `encounters.ts` for its companions, `campaign.ts` for the stage at which a nation raises it or the line it belongs to. **Add a stage**: append one entry to `STAGES` and one column to `MUSTER` and `LINEAGES` in `campaign.ts`, and widen the type `Stage`.
Descriptions, figures, roster and combat follow from the data. **Change the map**: edit `src/data/territories.json` (spaces) and `roads.json` (connections), then `npm run map`.

## Damage and levels

- **A card deals the number written on it.** Warriors have no attack, defence or luck. Whatever changes a number is an effect the player can see: a flat bonus from a leader skill, trait, relic or stance is added first, then 攻勢 ×1.3, 弱体 ×0.75, 破れ ×1.4 and 会心 ×2 apply, then block. The chosen card lists every step (内訳), and `Part[]` in `battle.ts` is where they are recorded. The announced number of an enemy is the number it deals.
- **会心 is a gauge, not a chance.** It fills with attack cards when somebody in the party has a source for it, and doubles the next attack card when full.
- **Warriors differ by what they do.** The leader's leader skill and the traits of everyone standing work for the whole party, so three warriors make a combination. The leader wields the cards; techniques belong to their owner.
- **Levels** (`growth.ts`): each gives a little maximum HP without healing. Named warriors start with a trait, which grows stronger at 3, choose one of two paths at 5, improve their technique at 7 and gain a last ability at 10. Recruits stop at 7 with two steps. Whoever is behind the nation's best gains 20% more experience per missing level, at most double, so late recruits catch up and a rotating party loses little.

## Campaign

`campaign.ts` is one table for everything that changes with time. `GameState.progress` drives it: one point a turn, and one for every four spaces the four nations together have added to what they held at the start. It never falls, and no rule asks which nation has fallen or how many have.

| Stage | From | Rivals | Open country | Lords in their own castle |
| --- | --- | --- | --- | --- |
| 壱 群雄割拠 | 0 | Foot soldiers and ordinary warriors, two generals | 子狐, 子河童, 小鬼, 山犬, ... | One form |
| 弐 戦火拡大 | 9 | Specialists of the nation, four generals | 妖狐, 大河童, 赤鬼, 狼, ... with status effects and formations | A second form at 75% HP |
| 参 妖魔跳梁 | 20 | Elites who disrupt cards, six generals | 白狐, 黒河童, 獄卒鬼, 千疋狼, ... | A third form at 50% |
| 肆 天下争乱 | 32 | Legends of the nation, all generals, two sieges a turn | 天狐, 地獄河童, 大嶽丸, 八岐ノ大蛇, ... | A fourth form at 25% |

- **No jumps**: generals arrive one a turn, two soldiers a turn are replaced, and the groups of the open country grow up one by one. Levels rise by one for four points of progress, up to 12 for people without a name.
- **Lords** (`phases` in `foes.ts`): red cuts back after every third attack card, blue calls shadow clones and spoils the hand, yellow summons, curses and hides behind a barrier, black fires on everyone every turn and calls gunners. A blow never goes past the point at which a form begins, so a form cannot be skipped. A lord always holds the seat of the nation, with the best two guards of the stage beside him.
- **The black nation** holds the centre castle and is about one step ahead as a rival (`EDGE`): two levels, one more general, one more recruit a turn, and bodyguards of the next stage beside its lord. Early in a campaign the bot takes its castle in 4 to 50% of the attempts, those of the others in 63 to 100%. Whoever plays it meets rivals one level higher (`EDGE_AGAINST`).

## The other nations

- **Soldiers**: a rival raises 2 to 4 people a turn, whatever its purse, and more when hardly anyone is left; money is a matter for the player alone.
- **Land**: rivals staff what they hold, occupy vacant land next door for free, then weigh every neighbour by the chance to win and the worth of the place. They do not march without a fair chance, but a rival that has sat still for three turns marches at worse odds. They do not take each other's capitals: each lord stays for the player.
- **Mercy**: the guarded places of the player are attacked at most once a turn by all rivals together (twice in the last stage), and in the first two stages the next turn is quiet.
- **War among the others** decides who holds the land and nothing else. Nobody is wounded, killed or captured, so waiting does not wear a rival down.
- **Independent groups** share one action a turn. They go for the player's places in reach first, the unguarded and weakly held before the strong, and turn on a rival only when none is in reach. A group driven out settles on vacant land later.

## Interface

- Lacquer (dark indigo) carries the screens, washi (ivory) what is read closely, gold marks rank and confirmation, vermilion attack and the end of a turn. Kind, rarity and nation of a card are always written or drawn as well as coloured.
- The main sections open between the resources above and the navigation below, both of which stay in reach. Held sideways, a phone gets a side rail and a battle with the hand beside the field.
- 設定 has sound, volume, vibration (only where the browser offers it; iPhone browsers do not) and 動きを控えめに, which follows the system's reduced-motion setting and replaces movement by the plain result. They are stored in `sengoku.settings`, apart from the campaign.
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
| 剣術 (red) | 75 | 剣気, combos, wounds, counters, self-sacrifice, heavy blows |
| 忍術 (blue) | 75 | Poison, shuriken, evasion, traps and confusion, discarding, clones |
| 呪術 (yellow) | 75 | Familiars, doom, mana, giving cards up, curses as weapons, techniques |
| 砲術 (black) | 75 | Ammunition that is fired and loaded, powder for one heavy shot, piercing balls, bursts, volleys, cannons that go off on a later turn |
| 無色 (colourless) | 37 | For every nation: borrowed cards, bribery, dice, delayed energy, a new commander, ... |
| 状態札 / 呪い札 | 7 / 9 | States last for one battle; curses stay in the deck |
| Relics | 96 | 22 of them feed the cards of one nation and turn up only for it. 25 common, 27 uncommon, 17 rare, 5 from the merchant only, 8 treasures from rival capitals, each with a drawback, 14 unique to stories |
| Consumable items | 50 | 38 for every nation and 3 for each nation alone, in seven kinds: medicine, fire and poison, tools of the ninja, charms, things of war, books and letters, energy and mana |
| Stories | 40 | Each happens once per campaign |
| Recruits | 37 | Ordinary people, modest but each with a technique of their own: 25 without a nation, 5 of them spirits, and 3 of each nation. Spirits ask for a fraction of the salary (`yokaiSalaryPct`) |
| Named warriors | 58 | 7 of red, blue and yellow each, 9 of black, 28 without a nation. Only by capture, apart from those you start with |
| Enemy groups | 62 + 28 | 62 roaming groups in four tiers, one for each stage; 28 retinues that belong to a named warrior. About 90 common enemies with their own moves and habits, soldiers of the nations included |

A stance (構え) lasts for the battle. 放棄 cards leave the deck until the battle ends; tokens vanish and do not count as 放棄.
Every card keeps one effect. `tests/content.test.ts` plays every card, checks counts and rejects duplicates; `tests/mechanics.test.ts` covers states, enemy habits, stances and relics; `tests/items.test.ts` uses every item and covers how they are found, bought, carried and left behind; `tests/campaign.test.ts` covers the rivals, the black nation and the four stages under seven orders of conquest.

## Cards

`cards.ts` holds every card in one list; `school` decides who can find it.

| Where | What it offers |
| --- | --- |
| Start | 11 cards: 殴る ×5, 守る ×4 and two signature cards of the nation (counted in its 75) |
| Won battles | Three cards of the player's nation, choose one |
| First capture of a castle or landmark | The same, plus one colourless card among the choices |
| Merchant | Six cards of the nation, and a separate shelf of three colourless cards with higher prices |
| Stories | Cards of the nation; six of them offer colourless cards instead |
| States (状態札) | Thrown into the piles by enemies, a few by the player's own cards; never saved to the deck |
| Curses (呪い札) | From stories, some treasures and reaper-like enemies. Removed by the merchant or by stories, except 七代祟り |

Some cards stop to ask for cards (`BattleState.choice`); nothing else can be done until `choose` answers, and the question survives a reload.

## Stories, merchant, recruiting, wounds

Stories, merchant and recruiting are separate systems that share only gold, cards, relics and items.

- **Stories** (`sites.ts`): 40 in all, at the castles, landmarks and other notable spaces. A place is marked done the moment it is visited, and this is saved, so reloading, losing or retaking it never repeats the story. Name plates show ？ untold, ！ available, ✓ done. Consequences are applied one at a time from a saved queue; the visit ends the player's turn.
- **Merchant** (`shop.ts`): rolled once in `closeResult`, after a fought and won battle's card reward, never after a defeat, a bloodless capture or the final battle. The saved `shop.next` phase says where play resumes.
- **Consumable items** (`items.ts`, `GameState.items`): a list of their own, never part of the deck and outside the limit of one new card a turn. A battle works on a copy (`BattleState.items`), and what was used is gone whoever wins. Item damage is exactly the number written: no bonus, no 会心, nobody dodges it, only block stands in its way. An item that would do nothing is refused and stays on the belt (`itemRefusal`). Effects are the same kind of data as those of cards; `Runner.consume` works through them and waits when the player has to choose a card.
- **Recruiting** (`strategy.ts`): people marked `recruit` in `warriors.ts`; `home` ties them to a nation, and `recruitsOf` leaves out those of the rivals. The price is computed from the abilities they join with. Whether a kind is available is derived from the current roster, so a death or other loss reopens it without extra bookkeeping. They cannot be captured. Named warriors who lose their nation settle on neutral land, where they can be met and captured.

- **Wounds** (`WarriorState.hp`): stored on the warrior's own scale. Battles change the maximum (leader skills, relics, doubled enemy HP), so the share is converted on the way in (`hpIntoBattle`) and out (`hpAfterBattle`). `recover` runs once, when a full turn ends. `unitPower` scales with current HP, so the AI rests its wounded too.

Saves from version 3 on are upgraded on load; wounds keep their share when maximum HP changes. Decks from before the nations had their own cards are translated card by card into the player's own school.

## Provisional decisions

The design leaves these open. All are placeholders; the numbers are in `PROVISIONAL` in `src/data/config.ts` unless noted.

| Topic | Current placeholder |
| --- | --- |
| Governance, rebellion | Attribute and status field only; no effect |
| Income / salary order | Income first (`economyOrder`). Money may go negative without penalty |
| Death | A warrior reduced to 0 HP has a 12% chance to die for good, otherwise survives with 1 HP |
| Captured warriors | Serve the captor; recapturing your own restores them. Applied only if the captor's side wins |
| Warriors of a fallen nation | Wander, then take over neutral spaces (35% per turn each) as guards who can be captured |
| Parties short of three | Filled with generic soldiers |
| Damage | Multipliers of the states, size of the 会心 gauge, and every bonus in `warriors.ts`, `growth.ts` and `relics.ts` |
| Recovery | 20% of maximum HP per full turn for every warrior of every nation, stationed or not (`recoveryPct`) |
| Beaten down but alive | 1 HP |
| Last battle | 「1ターン休む」 passes a turn, as no nation is left to act |
| Enemies in player battles | 2.2 times HP; blows grow 5% per level. Tuned with the bot, which reads every card but plans no further than the turn: it wins 9 to 13 of 16 campaigns, depending on the nation |
| Drawn-out battles | From battle turn 9, every enemy blow gains 2 more each turn |
| Spoils | Gold after a win, one relic per castle or landmark, three treasures to choose from at a rival capital |
| Defence helpers | May come from other territories (only offence is restricted) |
| Landmarks | Which places count, their bonuses and guardians; auto-resolved AI battles ignore the bonuses |
| Rival nations | Do not attack on turn 1. All amounts of the four stages (`campaign.ts`), chances and thresholds of the AI (`config.ts`) |
| Capital bonuses | `CAPITAL_BONUS` in `factions.ts` |
| Ammunition | 3 at the start, 1 loaded each turn, at most 6; four cannons at a time |
| Story notices | 50% per turn for each stationed place, at most two at a time |
| Merchant | 30% on the first win, +20 points per further win, never twice in a row; six cards of the nation (one half price), three colourless cards, three items, three relics, one removal |
| Consumable items | Three places on the belt (`itemSlots`), 傷薬 to start with. 40% after a won battle, 10 points less after each find and more after each miss; 25% when vacant land is occupied; prices and rarity in `config.ts`, all amounts in `items.ts` |
| Prices and story gold | Grow by 125% per conquered capital; removal costs more each time |
| Recruits | 28 kinds for each nation, join at a level that rises with the campaign; prices also grow by 50% per conquered capital |
| Relics, omens (effects lasting some battles), states, curses | All contents and values |
| Final boss | Simple three-unit fight; can be retried after a loss |
| Levels | HP per level, the levels at which abilities open, the catch-up bonus, all traits and paths |
| Experience, salaries, incomes, techniques, card list | All values |

## Credits

Symbols: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors (CC BY 3.0). Typefaces: Shippori Mincho B1 and Yuji Boku (SIL Open Font License 1.1).
