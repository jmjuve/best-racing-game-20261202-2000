[![Make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/jmjuve/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/jmjuve/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Sunset Sprint

A top-down grand prix at golden hour: pick one of two tracks and one of three
cars, then race three rivals over 3 laps. First across the chequered line wins.

## How to play

- Serve `game/` with any static server (`node serve.ts`, then open
  http://localhost:8080) — the game plays offline in a desktop browser.
- **Drive:** W A S D or arrow keys. Brake early for the hairpin, drift through
  the sweepers, stay off the grass — it scrubs your speed.
- **Choose:** click a track card and a car card on the title screen, or use the
  arrow keys and `1`/`2`/`3`, then press Enter or click **Start Race**.
- **Pause:** P or Esc. **Mute:** M. **Race again:** R on the results screen.

## The race

- **Two tracks:** Ember Circuit (fast sweepers, one long straight) and Harbor
  Loop (tight and twisty, where braking wins races).
- **Three cars that play differently:** Comet GT (balanced), Vortex F1 (fastest
  top speed, lazy launch), Badger Hatch (rocket acceleration, lower top speed).
- **A field that stays close:** three rival drivers — Mira, Kai and Sable —
  brake for corners, hold their own racing lines and rubber-band gently, so
  nobody runs away with it.
- **Feel:** a 3-2-1 start-light countdown, drift sparks, dust on the grass,
  speed lines of pace in the speed readout, and a synthesized engine hum and
  tyre hiss (WebAudio, no audio files).
- **The HUD stays off the road:** lap counter, live position tower with gaps,
  race and best-lap times, and a big km/h readout with a speed bar.

## Files

- `game/index.html` — the page; `game/src/main.js` runs the race.
- `game/src/config.js` — tracks, cars and race rules.
- `game/src/track.js` — the track centreline and "where am I" geometry.
- `game/src/car.js` — shared car physics (player and rivals).
- `game/src/rivals.js` — rival AI: racing line, corner braking, rubber-banding.
- `game/src/render.js` — everything drawn on the canvas.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized sound.
- `game/src/shots.js` — the deterministic states behind `screenshots/`.
- `main.ts` — hands the game in (copies `game/` and `screenshots/`, writes the
  dossier with `vendor/makefun-game.ts`).

## License

MIT — see `LICENSE`.
