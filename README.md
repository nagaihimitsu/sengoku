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
npx vite-node tests/balance.ts   # bot win rates, for tuning
```

`dist/` is static with relative URLs: put it on any web host. (Opening `index.html` through `file://` does not work; browsers block modules there.)

## How to play

1. Choose the red, blue or yellow nation. Losing your capital (marked 本拠) ends the game.
2. The round spaces and castles on the map are the territories; the roads between them decide what is adjacent. Tap one for details. Spaces with a pulsing white ring can be attacked, **once per turn**.
3. Station one warrior per territory. They change its income and lead its defence, but cannot attack while stationed. A territory without a warrior standing on it falls without a battle.
4. Battle: three warriors share one deck. Cards cost 気力 (energy); tapping a warrior uses their technique for 霊力 (mana). The label over an enemy shows its next action.
5. An enemy at 10 HP or lower can be captured (one attempt per battle turn). Captives join you if you win.
6. Winning offers one card, at most one per full turn from any source.
7. Taking a rival capital gives you all of that nation's land, +1 energy, +1 draw and +25 mana regeneration.
8. After both capitals fall, defeat the invader from the heavens to win.

Progress autosaves in the browser; 設定 has a separate manual save.

## Structure

| Path | Purpose |
| --- | --- |
| `src/data/` | Warriors, cards, territories, factions, events, balance (`config.ts`), generated descriptions |
| `src/engine/battle.ts` | Combat rules. Pure state plus an event list the UI animates |
| `src/engine/strategy.ts` | Turns, conquest, AI, economy, progression, rewards, saves |
| `src/ui/` | Screens, map renderer, SVG characters, scenes and card art drawn from data (`art.ts`), sound |
| `tools/build_map.py` | Traces the painted roads and prepares the castle recolours from `assets-src/map.png` (`npm run map`; needs numpy, scipy, pillow) |

**Add a warrior**: append one `w(...)` entry in `src/data/warriors.ts`. **Add a card**: append one entry in `src/data/cards.ts`.
Descriptions, figures, roster and combat follow from the data. **Change the map**: edit `src/data/territories.json` (spaces) and `roads.json` (connections), then `npm run map`.

## Map

The board is the supplied art: its 60 round spaces, 8 castles and 11 landmarks (waterfall, island tower, ruins, lighthouse, ...) are the territories, joined by its painted roads.
Each landmark has its own guardian and gives its holder a small bonus in every battle (`bonus` in `territories.json`). Every space is defended when a game starts.
Capitals are the upper-left (blue), upper-right (yellow) and lower-centre (red) castles; the centre castle and the other four are neutral.
Each nation starts with its capital and four spaces of equal income, seven warriors and one foot soldier, 8 steps from either rival and 4 from the centre castle, with one landmark next door (checked by a test).
A road without a third value in `roads.json` is traced from the art. An entry with one is a straight link, drawn dotted in the game, where the art shows no complete road.

## Provisional decisions

The design leaves these open. All are placeholders; the numbers are in `PROVISIONAL` in `src/data/config.ts` unless noted.

| Topic | Current placeholder |
| --- | --- |
| Governance, rebellion | Attribute and status field only; no effect |
| Income / salary order | Income first (`economyOrder`). Money may go negative without penalty |
| Death | A warrior reduced to 0 HP has a 12% chance to die for good, otherwise recovers after the battle |
| Captured warriors | Serve the captor; recapturing your own restores them. Applied only if the captor's side wins |
| Warriors of a fallen nation | Become masterless (浪人) and may be hired through an event |
| Parties short of three | Filled with generic soldiers |
| Card damage | Listed value × the party's average Attack ÷ 10 |
| HP between battles | Fully restored |
| Enemies in player battles | Double HP and a fixed attack base, tuned with the bot |
| Defence helpers | May come from other territories (only offence is restricted) |
| Landmarks | Which places count, their bonuses and guardians; auto-resolved AI battles ignore the bonuses |
| Rival nations | Do not attack on turn 1 |
| Events | Four simple ones in `src/data/events.ts` |
| Final boss | Simple three-unit fight; can be retried after a loss |
| Experience, salaries, incomes, techniques, card list | All values |
