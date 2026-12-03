// Sunset Sprint: screenshots — deterministic states for the four captures, so
// each screenshot is a real render of the game's own code, frozen mid-moment:
// the grid at the lights, a mid-race fight, a drift through the hairpin, and
// the finish. The game never advances while a shot is staged.

import { TOTAL_LAPS } from './config.js';
import { sampleAtDistance } from './track.js';

// Put a car on the track at a distance along it, at a lateral offset, at speed.
// `dist` is total progress (lapsDone * L + distance into the lap).
function stageCar(car, game, dist, lateral, speed) {
  const p = sampleAtDistance(game.track, dist, 0);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.trackIndex = p.index;
  car.lap = 1;
  car.lapsDone = 0;
  car.passedMidGate = false;
  car.offTrack = Math.abs(lateral) > game.track.halfWidth;
  car.lateral = lateral;
  car.lapDist = ((dist % game.track.length) + game.track.length) % game.track.length;
  car.lastLocDist = car.lapDist;
}

export function applyShot(game, shot) {
  const track = game.track;
  const L = track.length;
  const [player, r1, r2, r3] = game.racers;
  game.race.timeMs = 0;

  if (shot === 'start') {
    // The grid at the chequered line, lights about to go out.
    game.phase = 'countdown';
    game.countdown = { step: 2, timer: 1.6, beeped: 2 };
    game.race.timeMs = 0;
    return;
  }

  if (shot === 'play') {
    // Lap 2, mid-race: the player chasing the leader down the back straight,
    // the field spread through the corners behind. Distances are total progress
    // (lapsDone * L + distance into the lap), so a car a lap down sits below L.
    game.phase = 'racing';
    game.race.timeMs = 83400;
    stageCar(player, game, L * 1.12, -8, 390);
    stageCar(r1, game, L * 1.19, 14, 385);
    stageCar(r2, game, L * 1.05, -20, 300);
    stageCar(r3, game, L * 0.92, 10, 320);
    player.lapsDone = 1;
    player.lap = 2;
    player.lapStartTime = 41000;
    player.bestLapMs = 41200;
    player.lastLapMs = 41200;
    r1.lapsDone = 1;
    r1.lap = 2;
    r2.lapsDone = 1;
    r2.lap = 2;
    r3.lapsDone = 0;
    r3.lap = 1;
    return;
  }

  if (shot === 'drift') {
    // The player sliding through the hairpin with sparks flying, lap 2.
    game.phase = 'racing';
    game.race.timeMs = 61200;
    player.lapsDone = 1;
    player.lap = 2;
    player.lapStartTime = 19000;
    player.bestLapMs = 40800;
    player.lastLapMs = 40800;
    const hairpin = sampleAtDistance(track, L * 0.62, 0);
    player.x = hairpin.x;
    player.y = hairpin.y;
    player.angle = hairpin.angle + 0.35;
    player.speed = 295;
    player.trackIndex = hairpin.index;
    player.lapDist = L * 0.62;
    player.lastLocDist = L * 0.62;
    player.drifting = true;
    player.steer = 0.9;
    player.sparks = [
      { x: player.x - 14, y: player.y + 8, life: 0.2, max: 0.25 },
      { x: player.x - 18, y: player.y + 2, life: 0.15, max: 0.25 },
      { x: player.x - 10, y: player.y + 12, life: 0.22, max: 0.25 },
      { x: player.x - 22, y: player.y - 4, life: 0.1, max: 0.25 },
    ];
    stageCar(r1, game, L * 0.66, -16, 250);
    stageCar(r2, game, L * 0.58, 18, 260);
    stageCar(r3, game, L * 0.52, -10, 240);
    r1.lapsDone = 1;
    r1.lap = 2;
    r2.lapsDone = 1;
    r2.lap = 2;
    r3.lapsDone = 1;
    r3.lap = 2;
    return;
  }

  if (shot === 'end') {
    // The chequered flag: the player took the win on the final lap.
    game.phase = 'finished';
    game.race.timeMs = 132800;
    stageCar(player, game, L * 0.02, -6, 0);
    stageCar(r1, game, L * 0.97, 16, 0);
    stageCar(r2, game, L * 0.93, -18, 0);
    stageCar(r3, game, L * 0.88, 8, 0);
    player.lapsDone = TOTAL_LAPS;
    player.lap = TOTAL_LAPS;
    player.finished = true;
    player.finishMs = 132800;
    player.bestLapMs = 40150;
    player.lastLapMs = 42300;
    r1.lapsDone = TOTAL_LAPS - 1;
    r1.finished = true;
    r1.finishMs = 134100;
    r2.lapsDone = TOTAL_LAPS - 1;
    r2.lap = TOTAL_LAPS;
    r2.finished = true;
    r2.finishMs = 136400;
    r3.lapsDone = TOTAL_LAPS - 1;
    r3.lap = TOTAL_LAPS;
    r3.finished = true;
    r3.finishMs = 139700;
    return;
  }

  // Unknown shot name: fall back to the grid.
  game.phase = 'countdown';
  game.countdown = { step: 0, timer: 0, beeped: -1 };
}
