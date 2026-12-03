// Sunset Sprint: car physics — one shared model for the player and the rivals.
// Arcade handling: accelerate, brake, reverse, steer by speed, drift on hard
// steering, and grass that scrubs speed. No car ever leaves the world.

import { KMH_PER_PX_S } from './config.js';
import { locateOnTrack } from './track.js';

export function makeCar(shell, isPlayer) {
  return {
    shell,
    isPlayer: !!isPlayer,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    drifting: false,
    offTrack: false,
    offTrackTime: 0,
    lateral: 0,
    trackIndex: 0,
    progress: 0,
    lap: 1,
    lapsDone: 0,
    lapDist: 0,
    lastLocDist: 0,
    lapStartTime: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    finished: false,
    finishMs: 0,
    sparks: [],
    dust: [],
    passedMidGate: false,
  };
}

export function placeOnGrid(car, track, slot, lateralOffset) {
  const behind = 34 + slot * 30;
  const s = track.samples[0];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  car.x = s.x - Math.cos(s.angle) * behind + nx * lateralOffset;
  car.y = s.y - Math.sin(s.angle) * behind + ny * lateralOffset;
  car.angle = s.angle;
  car.speed = 0;
  car.trackIndex = 0;
  car.progress = -behind;
  car.gridOffset = -behind;
  // The grid sits behind the line: distance into the current lap starts
  // negative, and the locator's raw distance at the grid is just before the
  // line (near the track's full length) — both describe the same spot.
  car.lapDist = -behind;
  car.lastLocDist = track.samples[track.count - 1].dist;
  car.lap = 1;
  car.lapsDone = 0;
  car.finished = false;
  car.finishMs = 0;
  car.passedMidGate = false;
  car.bestLapMs = 0;
  car.lastLapMs = 0;
}

// Drive the car one step. `drive` is { throttle, brake, steer } with steer in
// [-1, 1]; `dt` is seconds. Returns nothing; the car mutates in place.
export function stepCar(car, drive, dt, track) {
  const shell = car.shell;
  const offTrackFactor = car.offTrack ? 0.45 : 1.0;

  if (drive.throttle > 0) {
    car.speed += shell.accel * drive.throttle * dt * (car.offTrack ? 0.55 : 1);
  }
  if (drive.brake > 0) {
    if (car.speed > 5) car.speed -= 560 * drive.brake * dt;
    else car.speed -= 150 * drive.brake * dt; // reverse, slow
  }
  // Drag and rolling resistance, heavier on grass.
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.22) * dt;
  const maxSpeed = shell.topSpeed * offTrackFactor;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -90) car.speed = -90;
  if (Math.abs(car.speed) < 2 && drive.throttle <= 0 && drive.brake <= 0) car.speed = 0;

  // Steering bites harder at low speed and washes out at the top end.
  const speedRatio = Math.min(1, Math.abs(car.speed) / shell.topSpeed);
  const steerAuthority = (2.9 - 1.5 * speedRatio) * shell.grip;
  const gripNow = car.offTrack ? 0.55 : 1;
  car.steer += (drive.steer - car.steer) * Math.min(1, dt * 10);
  const direction = car.speed >= 0 ? 1 : -1;
  car.angle += car.steer * steerAuthority * gripNow * dt * direction * Math.min(1, Math.abs(car.speed) / 60 + 0.15);

  // Drift: hard steering at speed slides the tail and throws sparks.
  car.drifting = Math.abs(car.steer) > 0.72 && Math.abs(car.speed) > 250 && !car.offTrack;
  const driftSlide = car.drifting ? car.steer * 0.35 : 0;
  const moveAngle = car.angle + driftSlide * 0.35;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;

  // Keep the car inside the world.
  car.x = Math.max(24, Math.min(1256, car.x));
  car.y = Math.max(24, Math.min(696, car.y));

  if (car.drifting && Math.random() < 0.6) {
    car.sparks.push({ x: car.x - Math.cos(car.angle) * 12, y: car.y - Math.sin(car.angle) * 12, life: 0.25, max: 0.25 });
  }
  if (car.offTrack && Math.abs(car.speed) > 60 && Math.random() < 0.5) {
    car.dust.push({ x: car.x, y: car.y, life: 0.5, max: 0.5 });
  }
  for (const p of car.sparks) p.life -= dt;
  for (const p of car.dust) p.life -= dt;
  car.sparks = car.sparks.filter((p) => p.life > 0);
  car.dust = car.dust.filter((p) => p.life > 0);
}

export function kmh(car) {
  return Math.round(Math.abs(car.speed) * KMH_PER_PX_S);
}

// Put a car that has been in the grass too long back on the centreline.
// Without this, cutting straight across the infield would beat driving the
// track; the reset keeps the racing line the fast way round.
export function resetCarToTrack(car, track) {
  const loc = locateOnTrack(track, car.x, car.y, car.trackIndex);
  const s = track.samples[loc.index];
  car.x = s.x;
  car.y = s.y;
  car.angle = s.angle;
  car.speed *= 0.35;
  car.trackIndex = loc.index;
  car.lastLocDist = loc.dist;
  car.offTrackTime = 0;
}

// Simple bumper-to-bumper shove so cars cannot pass through each other.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 26;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg;
        b.speed = avg;
      }
    }
  }
}
