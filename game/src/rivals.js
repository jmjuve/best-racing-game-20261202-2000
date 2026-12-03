// Sunset Sprint: rival AI — each driver chases a point ahead on the racing line,
// brakes early for corners, and rubber-bands gently so the field stays close.

import { locateOnTrack, pointAhead } from './track.js';

export function makeRival(car, driver) {
  car.driver = driver;
  return car;
}

// One AI step: returns a drive command { throttle, brake, steer } for the car.
export function driveRival(car, track, raceTime, playerProgress) {
  const loc = locateOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = loc.index;
  car.offTrack = loc.offTrack;
  car.lateral = loc.lateral;

  // Aim at the centreline ahead, offset to this driver's preferred line.
  const lookAhead = 90 + Math.abs(car.speed) * 0.45;
  const target = pointAhead(track, car.trackIndex, lookAhead);
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const tx = target.x + nx * car.driver.offset;
  const ty = target.y + ny * car.driver.offset;

  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corner speed: the sharper the bend ahead, the slower the target.
  const bend = track.curvature[car.trackIndex];
  let targetSpeed = car.shell.topSpeed * car.driver.skill;
  if (bend > 0.5) targetSpeed = Math.min(targetSpeed, 175);
  else if (bend > 0.28) targetSpeed = Math.min(targetSpeed, 265);
  else if (bend > 0.14) targetSpeed = Math.min(targetSpeed, 350);

  // Rubber-band: a rival far behind the player finds a little extra pace, and
  // one far ahead eases off, so the field stays close for a whole race.
  const myProgress = car.progress;
  const gap = playerProgress - myProgress;
  if (gap > 350) targetSpeed *= 1.05;
  else if (gap < -350) targetSpeed *= 0.96;

  // Gentle wobble so rivals do not look like they run on rails.
  const wobble = Math.sin(raceTime * 0.9 + car.shell.number) * 0.08;

  if (car.speed < targetSpeed) return { throttle: 1, brake: 0, steer: steer + wobble };
  return { throttle: 0, brake: 0.8, steer: steer + wobble };
}
