# Emberfall Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/kkazushi-eng/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/kkazushi-eng/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete, original lane-based card battler that runs in desktop Chrome from
plain static files — no build step, no network requests, no image or audio
assets (card art is inline SVG, sound is synthesized with WebAudio).

![Title screen](screenshots/1-title.jpg)
![Mid-battle](screenshots/2-play.jpg)

## The game

Three lanes. Four elements — **Ember**, **Tide**, **Thorn** and **Stone** —
each with its own colour and glyph. Twenty-four original cards, from the
1-mana Cinder Imp to the 8-mana Gilded Colossus.

- Play cards from your hand into your three lanes. Mana grows by 1 each
  round (up to 8) and refills every turn.
- When you press **End Turn**, each ready card strikes the card across its
  lane — or the enemy hero if that lane is open. Cards need a turn to wake
  up, unless they have **Swift**.
- Keywords that combo across lanes: **Swift** (attacks at once, strikes
  first), **Shield** (blocks the first hit), **Drain** (heals your hero),
  **Blast** (singes adjacent lanes), **Thorns** (bites attackers back),
  **Rage** (+2 Attack when it survives damage), **Mend** and **Insight**
  (heal / draw on play).
- Beat **three opponents** in a row — Sef the Bramble Witch, Rho Captain of
  Cinders, and the Ashen Sovereign. After each win you draft 1 of 3 cards
  into your deck. Lose, and you can retry the battle or start a new campaign.
- Empty decks deal escalating fatigue damage, so every game ends. The AI
  values trades, blocks lethal lanes, and takes lethal when it sees it;
  three difficulties bend how faithfully it plays.

## Controls

| Input | Action |
| --- | --- |
| Click card, then click lane | Play a card |
| `1`–`5` | Select a card in hand |
| `←` / `→` + `Enter` | Choose a lane and play |
| `E` or `Space` | End turn (your cards attack) |
| `M` | Mute / unmute sound |
| `Esc` | Cancel selection |
| `R` | Play again / retry on end screens |

Playable cards glow gold; the selected card lifts and its legal lanes light
up. Damage numbers, screen shake, a battle log and a live score panel
(battles won, damage dealt, turns) keep every exchange readable.

## Run it

```sh
node serve.ts          # serves game/ — open the printed address in Chrome
```

Or serve the `game/` folder with any static HTTP server and open
`index.html`. Add `?seed=N` for a deterministic shuffle, or
`?shot=start|play|win|lose&seed=1` to stage those screens.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library.

## Layout

- `game/index.html` — the page shell
- `game/src/cards.js` — the 24-card pool, elements, opponents, decks
- `game/src/logic.js` — pure battle rules and the AI (headless-testable)
- `game/src/render.js` — card faces, backs, hero panels (inline SVG art)
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/main.js` — screens, campaign flow, input, animation
- `game/src/style.css` — the table, cards and screens
- `main.ts` / `serve.ts` — hand-in program / local static server

MIT licensed; see `LICENSE`.
