[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/faaatopoa-byte/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/faaatopoa-byte/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Lantern League

Five-a-side night football under strings of glowing lanterns. You lead
Ember, in orange, against Tide, in blue, on a striped city pitch ringed by
a coloured crowd. A match lasts two 45-second halves on a 0–90 minute
clock, and the night is won by shaping attacks — passing into space,
pressing the carrier, and placing charged shots past a diving keeper —
not by chasing the ball.

## How it plays

- **Move**: WASD or arrow keys. **Shift** sprints; sprinting drains the
  controlled player's stamina, which recovers while jogging or standing,
  and tired legs run slower.
- **Pass**: X, or left-click toward the receiver. The pass travels with
  lead on the receiver and can be intercepted, so close the lane before
  you play it. A dotted arrow shows the likely receiver.
- **Shoot**: hold Z to charge, release to strike. A charged shot rises off
  the ground with a growing shadow; full charge can lift over the keeper
  or clear the bar. Aim with your movement keys to bend it to a corner.
- **Press / switch**: C or right-click switches you to the Ember player
  nearest the ball and sends a teammate pressing the carrier. Opponents do
  the same to you, and their second man closes your best passing lane.
- **Tackle**: Space lunges at the carrier when defending. Front-on tackles
  usually win the ball; a missed lunge leaves you stumbling.
- **Match flow**: kickoffs after goals, a halftime whistle with sides
  swapped, throw-ins, corners and goal kicks, a GOAL banner with confetti
  and a jumping crowd, then a full-time panel with the final score and a
  Play Again button.

Teammates make support runs into the channels, Tide dribbles, passes under
pressure and shoots in range, and both keepers track the ball, rush loose
balls and dive at shots — catching what they can reach and parrying the
rest. Everything is drawn in code on a 1280×720 canvas, and every sound —
kick, whistle, crowd cheer, post ping, tackle — is synthesized with
WebAudio. No images, no audio files, no libraries, no network.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```
node serve.ts
```

Then visit http://localhost:8080. Add `?shot=cover`, `?shot=goal`,
`?shot=midfield` or `?shot=fulltime` to stage the four screenshot moments.

## Layout

- `game/index.html` — the page; `game/src/` holds one job per file:
  `main.js` (boot and loop), `config.js` (pitch, kits, timing),
  `pitch.js` (grass, markings, goals, crowd), `players.js` (teams,
  stamina, kits), `ball.js` (ball physics, passes, rising shots),
  `ai.js` (support runs, pressing, lanes, keeper dives), `input.js`
  (keyboard and mouse), `match.js` (clock, goals, restarts, full time),
  `hud.js` (scoreboard, clock, stamina), `audio.js` (synthesized sound),
  `render.js` (frame drawing), `shots.js` (screenshot staging).
- `playtest.mjs` — a headless playthrough: `node playtest.mjs` plays a
  full match to full time and checks goals, kickoffs, passes, keeper
  dives, stamina and restarts.
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the kit's
  dossier library.

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entered in make.fun's [Best Soccer Game](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty.
