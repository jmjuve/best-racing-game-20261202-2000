// Sunset Sprint: track geometry — Catmull-Rom centreline, curvature, and the
// "where am I on the track" query every car (player and AI) uses each frame.

import { TRACK_HALF_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build a sampled closed loop from control points. Each sample carries its
// position, the tangent angle, and the distance along the track from the start.
export function buildTrack(def) {
  const pts = def.controlPoints;
  const n = pts.length;
  const samples = [];
  const SEGMENTS = 14;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SEGMENTS; k++) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SEGMENTS));
    }
  }
  // Cumulative distance and tangent per sample. The raw points are snapshotted
  // first: each sample is overwritten with its object in turn, so reading the
  // next point from `samples` would see the object, not the point.
  const raw = samples.map((p) => [p[0], p[1]]);
  let length = 0;
  const count = samples.length;
  for (let i = 0; i < count; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    samples[i] = { x: a[0], y: a[1], dist: length, angle: Math.atan2(dy, dx) };
    length += seg;
  }
  // Curvature ahead: how sharply the track bends in the next stretch, used by the
  // AI to brake early and by the renderer for the kerbs.
  const curvature = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a1 = samples[i].angle;
    const a2 = samples[(i + 18) % count].angle;
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curvature[i] = Math.abs(d);
  }
  return {
    def,
    samples,
    count,
    length,
    curvature,
    halfWidth: TRACK_HALF_WIDTH,
    startIndex: 0,
  };
}

// A point on the centreline `ahead` pixels beyond sample `index`.
export function pointAhead(track, index, ahead) {
  const target = (track.samples[index].dist + ahead) % track.length;
  return sampleAtDistance(track, target);
}

export function sampleAtDistance(track, dist) {
  const d = ((dist % track.length) + track.length) % track.length;
  // Binary search on the monotone dist field.
  let lo = 0;
  let hi = track.count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].dist <= d) lo = mid;
    else hi = mid - 1;
  }
  const s = track.samples[lo];
  const next = track.samples[(lo + 1) % track.count];
  const segLen = (next.dist - s.dist + track.length) % track.length || 1;
  const t = Math.min(1, Math.max(0, (d - s.dist) / segLen));
  return {
    x: s.x + (next.x - s.x) * t,
    y: s.y + (next.y - s.y) * t,
    angle: s.angle,
    index: lo,
  };
}

// Nearest-centreline query, searched in a window around the car's last known
// index so a shortcut across the infield can never teleport a car forward.
export function locateOnTrack(track, x, y, hintIndex) {
  const WINDOW = 60;
  let best = hintIndex;
  let bestD2 = Infinity;
  for (let k = -WINDOW; k <= WINDOW; k++) {
    const i = (((hintIndex + k) % track.count) + track.count) % track.count;
    const s = track.samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  const s = track.samples[best];
  const dx = x - s.x;
  const dy = y - s.y;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const lateral = dx * nx + dy * ny;
  return { index: best, dist: s.dist, lateral, offTrack: Math.abs(lateral) > track.halfWidth };
}
