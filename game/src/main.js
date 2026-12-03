// Sunset Sprint: main — the race itself. Owns the state machine (menu, countdown,
// racing, paused, finished), lap counting with a mid-track gate, the live
// standings, and the frame loop. Play it with keyboard and mouse, offline.

import { TRACKS, CARS, RIVAL_SHELL, RIVAL_DRIVERS, TOTAL_LAPS, COUNTDOWN_SECONDS, WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { buildTrack, locateOnTrack } from './track.js';
import { makeCar, placeOnGrid, stepCar, separateCars, resetCarToTrack } from './car.js';
import { makeRival, driveRival } from './rivals.js';
import { makeScenery, drawGame, formatTime } from './render.js';
import { makeInput, readDrive, pressed, takeClicks, clickIn } from './input.js';
import { makeAudio, ensureAudio, updateEngineSound, beep, fanfare } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_WIDTH;
canvas.height = WORLD_HEIGHT;

const game = {
  phase: 'menu',
  trackIndex: 0,
  carIndex: 0,
  tracks: TRACKS,
  cars: CARS,
  track: buildTrack(TRACKS[0]),
  scenery: null,
  player: null,
  racers: [],
  standings: [],
  race: { timeMs: 0, startedAt: 0 },
  countdown: { step: 0, timer: 0, beeped: -1 },
  input: makeInput(canvas),
  audio: makeAudio(),
  resetFlash: 0,
  trackCards: [],
  carCards: [],
  startButton: null,
  againButton: null,
  shotMode: null,
};
game.scenery = makeScenery(game.track);

const statusEl = document.getElementById('status');
function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// Build the grid: the player plus three rivals, each in their own shell.
export function setupRace() {
  game.track = buildTrack(TRACKS[game.trackIndex]);
  game.scenery = makeScenery(game.track);
  const playerShell = CARS[game.carIndex];
  const rivalShells = [...CARS.filter((c) => c.id !== playerShell.id), RIVAL_SHELL];
  const player = makeCar(playerShell, true);
  const racers = [player];
  RIVAL_DRIVERS.forEach((driver, i) => {
    racers.push(makeRival(makeCar(rivalShells[i], false), driver));
  });
  // Grid order: rivals ahead, player at the back — fight through the field.
  const gridOrder = [racers[1], racers[2], racers[3], racers[0]];
  gridOrder.forEach((car, slot) => {
    placeOnGrid(car, game.track, slot, slot % 2 === 0 ? -18 : 18);
  });
  game.player = player;
  game.racers = racers;
  game.standings = [...racers];
  game.race.timeMs = 0;
  game.countdown = { step: 0, timer: 0, beeped: -1 };
  game.phase = 'countdown';
  announce('Race starting. Three, two, one, go.');
}

function updateStandings() {
  for (const car of game.racers) {
    car.progress = car.lapsDone * game.track.length + car.lapDist;
  }
  game.standings = [...game.racers].sort((a, b) => b.progress - a.progress);
}

// A lap counts only after the car passed the mid-track gate, so cutting the
// infield can never steal a lap. The gate is tracked on `lapDist`, the car's
// continuous distance into its current lap: it starts slightly negative (the
// grid sits behind the line), so crossing the line at the start begins lap 1
// instead of ending one, and big locator jumps are ignored.
function updateLap(car, nowMs) {
  const loc = locateOnTrack(game.track, car.x, car.y, car.trackIndex);
  car.trackIndex = loc.index;
  car.offTrack = loc.offTrack;
  car.lateral = loc.lateral;
  const L = game.track.length;
  let delta = loc.dist - car.lastLocDist;
  if (delta > L / 2) delta -= L;
  if (delta < -L / 2) delta += L;
  car.lastLocDist = loc.dist;
  if (delta > -150 && delta < 150) car.lapDist += delta;
  if (!car.passedMidGate && car.lapDist > L * 0.5) car.passedMidGate = true;
  if (car.passedMidGate && car.lapDist >= L) {
    car.lapsDone += 1;
    car.lap = Math.min(car.lapsDone + 1, TOTAL_LAPS);
    car.passedMidGate = false;
    car.lapDist -= L;
    const lapMs = nowMs - car.lapStartTime;
    car.lastLapMs = lapMs;
    if (lapMs > 0 && (car.bestLapMs === 0 || lapMs < car.bestLapMs)) car.bestLapMs = lapMs;
    car.lapStartTime = nowMs;
    if (car.isPlayer) announce(`Lap ${car.lap} of ${TOTAL_LAPS}.`);
    if (car.lapsDone >= TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishMs = nowMs;
      if (car.isPlayer) {
        game.phase = 'finished';
        fanfare(game.audio);
        announce('Race finished.');
      }
    }
  }
}

function startCountdownStep() {
  const c = game.countdown;
  if (c.step !== c.beeped) {
    beep(game.audio, c.step >= COUNTDOWN_SECONDS);
    c.beeped = c.step;
  }
}

function update(dt) {
  const input = game.input;
  const clicks = takeClicks(input);
  if (game.resetFlash > 0) game.resetFlash -= dt;

  if (pressed(input, 'm') && (game.phase === 'racing' || game.phase === 'paused' || game.phase === 'finished')) {
    game.audio.muted = !game.audio.muted;
    input.keys.delete('m');
  }

  if (game.phase === 'menu') {
    for (const card of game.trackCards) {
      if (clickIn(clicks, card.x, card.y, card.w, card.h)) game.trackIndex = card.index;
    }
    for (const card of game.carCards) {
      if (clickIn(clicks, card.x, card.y, card.w, card.h)) game.carIndex = card.index;
    }
    if (clicks.length > 0 && game.startButton && clickIn(clicks, game.startButton.x, game.startButton.y, game.startButton.w, game.startButton.h)) {
      ensureAudio(game.audio);
      setupRace();
      return;
    }
    if (pressed(input, 'enter')) {
      ensureAudio(game.audio);
      setupRace();
      return;
    }
    if (pressed(input, 'arrowleft') || pressed(input, 'a')) {
      game.trackIndex = (game.trackIndex + TRACKS.length - 1) % TRACKS.length;
      input.keys.delete('arrowleft');
      input.keys.delete('a');
    }
    if (pressed(input, 'arrowright') || pressed(input, 'd')) {
      game.trackIndex = (game.trackIndex + 1) % TRACKS.length;
      input.keys.delete('arrowright');
      input.keys.delete('d');
    }
    if (pressed(input, '1', '2', '3')) {
      for (const n of ['1', '2', '3']) if (input.keys.has(n)) game.carIndex = Number(n) - 1;
      input.keys.delete('1');
      input.keys.delete('2');
      input.keys.delete('3');
    }
    return;
  }

  if (game.phase === 'countdown') {
    const c = game.countdown;
    c.timer += dt;
    const step = Math.floor(c.timer / 0.8);
    if (step !== c.step) {
      c.step = step;
      startCountdownStep();
    }
    if (c.step >= COUNTDOWN_SECONDS) {
      game.phase = 'racing';
      for (const car of game.racers) car.lapStartTime = 0;
      game.race.startedAt = performance.now();
      announce('Go!');
    }
    return;
  }

  if (game.phase === 'paused') {
    if (pressed(input, 'p', 'escape')) {
      game.phase = 'racing';
      input.keys.delete('p');
      input.keys.delete('escape');
    }
    return;
  }

  if (game.phase === 'finished') {
    updateEngineSound(game.audio, 0, false, false);
    if (pressed(input, 'r')) {
      input.keys.delete('r');
      setupRace();
      return;
    }
    if (clicks.length > 0 && game.againButton && clickIn(clicks, game.againButton.x, game.againButton.y, game.againButton.w, game.againButton.h)) {
      setupRace();
      return;
    }
    if (pressed(input, 'escape')) {
      game.phase = 'menu';
      input.keys.delete('escape');
    }
    return;
  }

  // Racing.
  if (pressed(input, 'p', 'escape')) {
    game.phase = 'paused';
    input.keys.delete('p');
    input.keys.delete('escape');
    return;
  }
  const nowMs = performance.now() - game.race.startedAt;
  game.race.timeMs = nowMs;
  ensureAudio(game.audio);

  const drive = readDrive(input);
  stepCar(game.player, drive, dt, game.track);
  updateLap(game.player, nowMs);
  for (const rival of game.racers.slice(1)) {
    if (rival.finished) continue;
    const command = driveRival(rival, game.track, nowMs / 1000, game.player.progress);
    stepCar(rival, command, dt, game.track);
    updateLap(rival, nowMs);
  }
  separateCars(game.racers);
  // A car in the grass too long gets put back on the track: cutting the
  // infield must never be faster than driving the circuit.
  for (const car of game.racers) {
    if (car.offTrack) {
      car.offTrackTime += dt;
      if (car.offTrackTime > 1.5) {
        resetCarToTrack(car, game.track);
        if (car.isPlayer) game.resetFlash = 1.2;
      }
    } else {
      car.offTrackTime = 0;
    }
  }
  updateStandings();
  updateEngineSound(game.audio, Math.abs(game.player.speed) / game.player.shell.topSpeed, game.player.drifting, true);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.shotMode) update(dt);
  drawGame(ctx, game);
  if (game.shotMode) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// Deterministic screenshot states: ?shot=start | play | drift | end.
// The game freezes on that frame so the capture is stable.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  setupRace();
  applyShot(game, shot);
  game.shotMode = shot;
  updateStandings();
}

// Diagnostics handle for play-testing: ?debug=1 exposes the live game state.
if (params.get('debug')) window.__game = game;

requestAnimationFrame(frame);
