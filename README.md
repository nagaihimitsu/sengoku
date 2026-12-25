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
npx vite-node tests/measure.ts foes|sites|cards|decks   # how hard each fight is, what each card and deck style is worth
```

`dist/` is static with relative URLs: put it on any web host. (Opening `index.html` through `file://` does not work; browsers block modules there.)

## How to play

1. Choose the red, blue or yellow nation. Losing your capital (marked 本拠) ends the game.
2. The round spaces and castles on the map are the territories; the roads between them decide what is adjacent. Tap one for details. Spaces with a pulsing white ring can be attacked, **once per turn**.
3. Station one warrior per territory. They change its income and lead its defence, but cannot attack while stationed. A territory without a warrior standing on it falls without a battle.
4. Battle: three warriors share one deck. Cards cost 気力 (energy); tapping a warrior uses their technique for 霊力 (mana). The label over an enemy shows its next action; tap the enemy for its habits and full move list. From battle turn 9 enemies grow angrier each turn.
   HP carries over between battles, won or lost. Everyone regains 20% of their maximum when a full turn ends, so rotate your warriors.
5. An enemy at 10 HP or lower can be captured (one attempt per battle turn). Captives join you if you win.
6. The territory panel shows who you will face and how to deal with them. Winning offers one card and some gold. The first capture of a castle or landmark also yields a relic, and a rival capital a choice of three treasures, strong but often with a drawback. Battles and stories together give at most one new card per full turn; cards bought from the merchant are separate.
7. Taking a rival capital gives you all of that nation's land, +1 energy, +1 draw and +25 mana regeneration.
8. A 「！」 over one of your stationed warriors means their castle, landmark or pagoda has a story to tell. Tap the warrior to visit: this uses the turn, and each place tells its story once.
9. After a won battle and its rewards, a travelling merchant may appear with cards, relics and a paid card removal.
10. 募兵 (recruiting) is open from every screen. It offers ordinary people for gold, one of each kind at a time. Named warriors are never for hire; capture them.
11. 図鑑 (title screen and 設定) lists every card, relic, enemy and term.
12. After both capitals fall, defeat the invader from the heavens to win.

Progress autosaves in the browser; 設定 has a separate manual save.

## Structure

| Path | Purpose |
| --- | --- |
| `src/data/` | Warriors, cards, relics, territories, factions, stories of places (`sites.ts`), enemy behaviour (`foes.ts`), who fights beside whom (`encounters.ts`), balance (`config.ts`), generated descriptions |
| `src/engine/battle.ts` | Combat rules. Pure state plus an event list the UI animates |
| `src/engine/strategy.ts` | Turns, conquest, AI, economy, progression, rewards, saves |
| `src/engine/sites.ts` | Stories of places: noticing, visiting, choices, consequences |
| `src/engine/shop.ts` | The travelling merchant: arrival, stock, prices, card removal |
| `src/ui/` | Screens, map renderer, SVG characters, scenes and card art drawn from data (`art.ts`), sound |
| `tools/build_map.py` | Traces the painted roads and prepares the castle recolours from `assets-src/map.png` (`npm run map`; needs numpy, scipy, pillow) |

**Add a warrior**: append one `w(...)` entry in `src/data/warriors.ts`. Use `hire(...)` for an ordinary person who can be recruited. **Add a card**: append one entry in `src/data/cards.ts`. **Add a relic**: `relics.ts`. **Add a story**: `sites.ts`. **Add an enemy**: `foes.ts` for its moves, `encounters.ts` for its companions.
Descriptions, figures, roster and combat follow from the data. **Change the map**: edit `src/data/territories.json` (spaces) and `roads.json` (connections), then `npm run map`.

## Map

The board is the supplied art: its 60 round spaces, 8 castles and 11 landmarks (waterfall, island tower, ruins, lighthouse, ...) are the territories, joined by its painted roads.
Each landmark has its own guardian and gives its holder a small bonus in every battle (`bonus` in `territories.json`). Every space is defended when a game starts.
Capitals are the upper-left (blue), upper-right (yellow) and lower-centre (red) castles; the centre castle and the other four are neutral.
Each nation starts with its capital and four spaces of equal income, seven warriors and one foot soldier, 8 steps from either rival and 4 from the centre castle, with one landmark next door (checked by a test).
A road without a third value in `roads.json` is traced from the art. An entry with one is a straight link, drawn dotted in the game, where the art shows no complete road.

## Content

| Kind | Count | Notes |
| --- | --- | --- |
| Cards | 100 | Five schools: 剣術 (combos, wounds), 忍術 (poison, evasion), 呪術 (doom, mana), 合戦 (block, heavy blows), 軍略 (cards, energy). Plus 4 tokens and 2 curses |
| Relics | 80 | 20 common, 20 uncommon, 13 rare, 5 from the merchant only, 8 treasures from rival capitals, most with a drawback, 14 unique to stories |
| Stories | 40 | Each happens once per campaign |
| Recruits | 25 | Ordinary people, modest but each with a technique of their own |
| Named warriors | 48 | Only by capture, apart from the seven you start with |
| Enemy groups | 34 + 27 | 34 roaming groups in three tiers; 27 retinues that belong to a named warrior. 26 common enemies with their own moves and habits |

A stance (構え) lasts for the battle. 放棄 cards leave the deck until the battle ends; tokens vanish and do not count as 放棄.
Every card keeps one effect. `tests/content.test.ts` plays every card, checks counts and rejects duplicates; `tests/mechanics.test.ts` covers states, enemy habits, stances and relics.

## Stories, merchant, recruiting, wounds

The first three are separate systems that share only gold, cards and relics.

- **Stories** (`sites.ts`): 40 in all, at the castles, landmarks and other notable spaces. A place is marked done the moment it is visited, and this is saved, so reloading, losing or retaking it never repeats the story. Name plates show ？ untold, ！ available, ✓ done. Consequences are applied one at a time from a saved queue; the visit ends the player's turn.
- **Merchant** (`shop.ts`): rolled once in `closeResult`, after a fought and won battle's card reward, never after a defeat, a bloodless capture or the final battle. The saved `shop.next` phase says where play resumes.
- **Recruiting** (`strategy.ts`): people marked `recruit` in `warriors.ts`. The price is computed from the abilities they join with. Whether a kind is available is derived from the current roster, so a death or other loss reopens it without extra bookkeeping. They cannot be captured. Named warriors who lose their nation settle on neutral land, where they can be met and captured.

- **Wounds** (`WarriorState.hp`): stored on the warrior's own scale. Battles change the maximum (leader skills, relics, doubled enemy HP), so the share is converted on the way in (`hpIntoBattle`) and out (`hpAfterBattle`). `recover` runs once, when a full turn ends. `unitPower` scales with current HP, so the AI rests its wounded too.

Saves from version 3 on are upgraded on load.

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
| Card damage | Listed value × the party's average Attack ÷ 10 |
| Recovery | 20% of maximum HP per full turn for every warrior of every nation, stationed or not (`recoveryPct`) |
| Beaten down but alive | 1 HP |
| Battles between AI nations | Both sides take wounds, the winner according to how close it was |
| Last battle | 「1ターン休む」 passes a turn, as no nation is left to act |
| Enemies in player battles | 2.2 times HP and a fixed attack base, tuned with the bot (it wins more than nine campaigns in ten; it also reads every card perfectly) |
| Drawn-out battles | From battle turn 9, enemy attacks grow 12% per turn |
| Spoils | Gold after a win, one relic per castle or landmark, three treasures to choose from at a rival capital |
| Defence helpers | May come from other territories (only offence is restricted) |
| Landmarks | Which places count, their bonuses and guardians; auto-resolved AI battles ignore the bonuses |
| Rival nations | Do not attack on turn 1 |
| Story notices | 50% per turn for each stationed place, at most two at a time |
| Merchant | 30% on the first win, +20 points per further win, never twice in a row; five cards (one half price), two relics, one removal |
| Prices and story gold | Grow by 125% per conquered capital; removal costs more each time |
| Recruits | 25 kinds, join at a level that rises with the turn count; prices also grow by 50% per conquered capital |
| Relics, omens (effects lasting some battles), curse card | All contents and values |
| Final boss | Simple three-unit fight; can be retried after a loss |
| Experience, salaries, incomes, techniques, card list | All values |
