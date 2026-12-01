[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Niuyyuy/survival-game-2026/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Niuyyuy/survival-game-2026/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberwild — a survival game

A complete, original 2D survival game that runs offline in a desktop browser from its own static files. Made for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200) — $100, 50 paid places.

**Gather by day. Build by dusk. Survive the wolves at night.**

You are a survivor in a wild clearing with a pond, pines, rocks and berry bushes. Chop wood, mine stone, pick berries. Craft a campfire, a shelter, a torch, berry stew. When night falls the wolves come — the fire's light slows them, your axe answers the rest. Survive as many days as you can.

## How to play

- **WASD / arrows** — move
- **Hold left click** — gather what is near (chop, mine, pick) and swing at wolves
- **Space** — swing at wolves
- **Q** — eat a berry (or stew, if you have none)
- **1** — campfire (5 wood + 3 stone) · **2** — shelter (8 wood + 2 stone) · **3** — torch (2 wood) · **4** — berry stew (2 berries)
- **R** — try again after game over · **M** — mute

Health, hunger, day and time-of-day, inventory and score are always on screen. Hunger drains faster at night; stay fed and warm near a fire to heal.

## Screenshots

The four scenes in `screenshots/` are real renders of this game's own code, staged deterministically with `?shot=` (`game/shots.json`): a day of gathering, a night with wolves at the campfire, crafting at camp, and dawn on day two.

## Structure

- `game/index.html` — the page
- `game/src/main.js` — boot and the fixed-step loop
- `game/src/world.js` — the rules: gathering, crafting, wolves, day and night
- `game/src/render.js` — canvas drawing, camera, night lighting, HUD
- `game/src/config.js` — tuning numbers
- `game/src/random.js` — seeded random
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio sounds (no audio files)
- `game/src/shots.js` — the deterministic screenshot scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged

## Run it locally

```sh
# serve game/ on http://localhost:8080
python3 -m http.server 8080 --directory game
# or: npx serve game
```

Hand in (outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
