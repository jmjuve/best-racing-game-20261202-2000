// Sunset Sprint: render — every pixel the player sees, drawn on one canvas:
// grass and scenery, the track with kerbs and the chequered line, the cars with
// their own silhouettes, sparks and dust, the HUD, and the menu screens.

import { WORLD_WIDTH, WORLD_HEIGHT, TOTAL_LAPS } from './config.js';
import { kmh } from './car.js';

// Deterministic scenery: the same trees every run, none of them on the track.
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointOnTrackNear(track, x, y, radius) {
  for (let i = 0; i < track.count; i += 4) {
    const s = track.samples[i];
    if (Math.hypot(s.x - x, s.y - y) < radius) return true;
  }
  return false;
}

export function makeScenery(track) {
  const rnd = seededRandom(1337);
  const trees = [];
  for (let i = 0; i < 90; i++) {
    const x = 30 + rnd() * (WORLD_WIDTH - 60);
    const y = 30 + rnd() * (WORLD_HEIGHT - 60);
    if (!pointOnTrackNear(track, x, y, 95)) trees.push({ x, y, r: 9 + rnd() * 9 });
  }
  const stands = [];
  for (let i = 0; i < 5; i++) stands.push({ x: 700 + i * 46, y: 640 });
  return { trees, stands };
}

export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const frac = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGrass(ctx, track, scenery) {
  const def = track.def;
  ctx.fillStyle = def.grassA;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.fillStyle = def.grassB;
  for (let y = 0; y < WORLD_HEIGHT; y += 72) {
    ctx.fillRect(0, y, WORLD_WIDTH, 36);
  }
  // Sandy runoff outside the hairpin (bottom-left) and the top sweeper.
  ctx.fillStyle = def.runoff;
  ctx.beginPath();
  ctx.ellipse(120, 470, 95, 70, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1090, 210, 80, 60, -0.3, 0, Math.PI * 2);
  ctx.fill();
  for (const t of scenery.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(t.x + 4, t.y + 5, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e4d1f';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7a33';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstand along the start straight.
  for (const s of scenery.stands) {
    ctx.fillStyle = '#5b3a6e';
    roundRect(ctx, s.x, s.y, 40, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) ctx.fillRect(s.x + 5 + i * 9, s.y + 6, 5, 5);
  }
}

function drawTrack(ctx, track) {
  const samples = track.samples;
  const n = track.count;
  const path = (offset) => {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      const x = s.x + nx * offset;
      const y = s.y + ny * offset;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Kerbs: red/white blocks along the outer edge.
  for (let i = 0; i < n; i += 2) {
    const s = samples[i];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const bend = track.curvature[i];
    if (bend < 0.12) continue;
    ctx.fillStyle = Math.floor(i / 6) % 2 === 0 ? '#e63946' : '#f8f9fa';
    ctx.save();
    ctx.translate(s.x + nx * (track.halfWidth + 3), s.y + ny * (track.halfWidth + 3));
    ctx.rotate(s.angle);
    ctx.fillRect(-4, -7, 8, 14);
    ctx.restore();
  }

  // Asphalt.
  ctx.fillStyle = '#3a3f4a';
  path(0);
  ctx.fill();
  ctx.fillStyle = '#434957';
  path(track.halfWidth - 8);
  ctx.fill();
  // Edge lines.
  ctx.strokeStyle = '#f8f9fa';
  ctx.lineWidth = 3;
  path(track.halfWidth - 4);
  ctx.stroke();
  path(-(track.halfWidth - 4));
  ctx.stroke();

  // Dashed centre line.
  ctx.strokeStyle = 'rgba(248,249,250,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 22]);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  drawFinishLine(ctx, track);
}

function drawFinishLine(ctx, track) {
  const s = track.samples[0];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const cols = 8;
  const rows = 2;
  const cellW = (track.halfWidth * 2) / cols;
  const cellH = 9;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - 1) * cellH;
      const across = -track.halfWidth + c * cellW;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.save();
      ctx.translate(s.x + Math.cos(s.angle) * along + nx * across, s.y + Math.sin(s.angle) * along + ny * across);
      ctx.rotate(s.angle);
      ctx.fillRect(0, 0, cellH, cellW);
      ctx.restore();
    }
  }
  // Start gantry: two posts and a banner over the line.
  ctx.fillStyle = '#22242c';
  ctx.fillRect(s.x + nx * (track.halfWidth + 6) - 3, s.y + ny * (track.halfWidth + 6) - 3, 6, 26);
  ctx.fillRect(s.x - nx * (track.halfWidth + 6) - 3, s.y - ny * (track.halfWidth + 6) - 3, 6, 26);
  ctx.fillStyle = '#ffd166';
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ SUNSET SPRINT ★', 0, -track.halfWidth - 14);
  ctx.restore();
}

function drawCar(ctx, car) {
  const shell = car.shell;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -13, -8 + 3, 28, 17, 6);
  ctx.fill();
  // Body by silhouette.
  ctx.fillStyle = shell.dark;
  if (shell.body === 'openwheel') {
    ctx.fillRect(-15, -11, 7, 5);
    ctx.fillRect(-15, 6, 7, 5);
    ctx.fillRect(9, -11, 7, 5);
    ctx.fillRect(9, 6, 7, 5);
    ctx.fillStyle = shell.color;
    roundRect(ctx, -14, -5, 28, 10, 5);
    ctx.fill();
    ctx.fillStyle = shell.dark;
    roundRect(ctx, -2, -3.5, 9, 7, 3);
    ctx.fill();
  } else if (shell.body === 'hatch') {
    roundRect(ctx, -14, -9, 28, 18, 5);
    ctx.fillStyle = shell.color;
    ctx.fill();
    ctx.fillStyle = '#20242e';
    roundRect(ctx, -3, -7, 10, 14, 3);
    ctx.fill();
    ctx.fillStyle = shell.color;
    ctx.fillRect(11, -9, 3, 18);
  } else {
    ctx.fillStyle = shell.color;
    roundRect(ctx, -15, -8, 30, 16, 7);
    ctx.fill();
    ctx.fillStyle = '#20242e';
    roundRect(ctx, -4, -6, 11, 12, 4);
    ctx.fill();
    ctx.fillStyle = shell.dark;
    ctx.fillRect(-15, -8, 4, 16);
  }
  // Number roundel on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(1, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(shell.number), 1, 0.5);
  // Player marker.
  if (car.isPlayer) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-6, -25);
    ctx.lineTo(6, -25);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Drift sparks and dust, in world space.
  for (const p of car.sparks) {
    ctx.fillStyle = `rgba(255, 209, 102, ${p.life / p.max})`;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  for (const p of car.dust) {
    ctx.fillStyle = `rgba(201, 163, 92, ${p.life / p.max * 0.6})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5 + (1 - p.life / p.max) * 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, game) {
  const player = game.player;
  const race = game.race;
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap, time, best lap.
  ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
  roundRect(ctx, 16, 14, 250, 96, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`TIME  ${formatTime(race.timeMs)}`, 30, 72);
  ctx.fillStyle = '#aeb6c6';
  ctx.fillText(`BEST  ${formatTime(player.bestLapMs)}`, 30, 96);

  // Position tower, left edge.
  const order = game.standings;
  ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
  roundRect(ctx, 16, 122, 250, 30 + order.length * 30, 10);
  ctx.fill();
  ctx.font = 'bold 16px system-ui, sans-serif';
  order.forEach((car, i) => {
    const y = 146 + i * 30;
    ctx.fillStyle = car.shell.color;
    ctx.fillRect(28, y - 12, 14, 14);
    ctx.fillStyle = car.isPlayer ? '#ffd166' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}`, 50, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.isPlayer ? 'YOU' : car.driver.name, 92, y);
    if (i > 0 && !car.finished) {
      const gap = (order[0].progress - car.progress) / 10;
      ctx.fillStyle = '#aeb6c6';
      ctx.textAlign = 'right';
      ctx.fillText(`+${gap.toFixed(1)}m`, 254, y);
      ctx.textAlign = 'left';
    }
  });

  // Speed readout, bottom-right.
  ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
  roundRect(ctx, 1050, 600, 214, 104, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh(player)), 1202, 652);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#aeb6c6';
  ctx.fillText('km/h', 1246, 652);
  const ratio = Math.min(1, Math.abs(player.speed) / player.shell.topSpeed);
  ctx.fillStyle = '#22242c';
  roundRect(ctx, 1064, 668, 186, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.drifting ? '#ff9f1c' : '#2ec4b6';
  roundRect(ctx, 1064, 668, 186 * ratio, 10, 5);
  ctx.fill();
  if (player.drifting) {
    ctx.fillStyle = '#ff9f1c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT!', 1157, 592);
  }

  // Track name, bottom-left.
  ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
  roundRect(ctx, 16, 660, 250, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.track.def.name.toUpperCase(), 30, 679);
  ctx.fillStyle = '#aeb6c6';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows drive · P pause · M mute', 30, 697);

  // Off-track warning.
  if (player.offTrack && game.phase === 'racing') {
    ctx.fillStyle = '#ff9f1c';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOWING DOWN', 640, 120);
  }
  if (game.resetFlash > 0 && game.phase === 'racing') {
    ctx.fillStyle = '#2ec4b6';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RESET — BACK ON TRACK', 640, 150);
  }
}

function drawCountdown(ctx, game) {
  const step = game.countdown.step;
  const label = step >= 3 ? 'GO!' : String(step + 1);
  // Start lights.
  const cx = 640;
  const cy = 300;
  ctx.fillStyle = 'rgba(10, 12, 20, 0.8)';
  roundRect(ctx, cx - 130, cy - 44, 260, 88, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const lit = step >= i;
    ctx.fillStyle = lit ? '#ff3b30' : '#4a2024';
    ctx.beginPath();
    ctx.arc(cx - 70 + i * 70, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = step >= 3 ? '#2ec4b6' : '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + 130);
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(12, 10, 26, 0.78)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('SUNSET SPRINT', 640, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('A top-down grand prix at golden hour — 3 laps, 4 cars, one winner.', 640, 142);

  // Track cards.
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#aeb6c6';
  ctx.fillText('CHOOSE YOUR TRACK', 640, 190);
  game.trackCards = [];
  game.tracks.forEach((t, i) => {
    const x = 300 + i * 360;
    const y = 205;
    const w = 320;
    const h = 96;
    game.trackCards.push({ x, y, w, h, index: i });
    const selected = game.trackIndex === i;
    ctx.fillStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.fillStyle = selected ? '#1a1a22' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(t.name, 640 + (i === 0 ? -180 : 180), y + 38);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#3d3d4d' : '#cfd6e4';
    ctx.fillText(t.blurb, 640 + (i === 0 ? -180 : 180), y + 66);
  });

  // Car cards.
  ctx.fillStyle = '#aeb6c6';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR CAR', 640, 350);
  game.carCards = [];
  game.cars.forEach((c, i) => {
    const x = 215 + i * 290;
    const y = 365;
    const w = 260;
    const h = 110;
    game.carCards.push({ x, y, w, h, index: i });
    const selected = game.carIndex === i;
    ctx.fillStyle = selected ? c.color : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.fillStyle = selected ? '#ffffff' : '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(`${c.name}  #${c.number}`, 640 + (i - 1) * 290, y + 36);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.9)' : '#cfd6e4';
    ctx.fillText(c.blurb, 640 + (i - 1) * 290, y + 62);
    ctx.fillText(`Top ${Math.round(c.topSpeed * 0.55)} km/h · ${c.accel > 300 ? 'Quick' : 'Steady'} launch`, 640 + (i - 1) * 290, y + 86);
  });

  // Start button.
  game.startButton = { x: 490, y: 520, w: 300, h: 64 };
  ctx.fillStyle = '#2ec4b6';
  roundRect(ctx, 490, 520, 300, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#0c1420';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('START RACE', 640, 561);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('or press Enter — W A S D or arrow keys to drive', 640, 622);
  ctx.fillText('3 laps · first across the chequered line wins', 640, 648);
}

function drawFinish(ctx, game) {
  const order = game.standings;
  const playerPlace = order.indexOf(game.player) + 1;
  ctx.fillStyle = 'rgba(12, 10, 26, 0.82)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = playerPlace === 1 ? '#ffd166' : '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(playerPlace === 1 ? 'YOU WIN!' : `P${playerPlace} — RACE OVER`, 640, 130);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`${game.track.def.name} · ${TOTAL_LAPS} laps · your best lap ${formatTime(game.player.bestLapMs)}`, 640, 166);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 390, 200, 500, 44 + order.length * 40, 12);
  ctx.fill();
  ctx.font = 'bold 18px system-ui, sans-serif';
  order.forEach((car, i) => {
    const y = 238 + i * 40;
    ctx.fillStyle = car.shell.color;
    ctx.fillRect(412, y - 14, 16, 16);
    ctx.fillStyle = car.isPlayer ? '#ffd166' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}`, 442, y);
    ctx.fillText(car.isPlayer ? 'YOU' : car.driver.name, 500, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfd6e4';
    ctx.fillText(car.finished ? formatTime(car.finishMs) : 'DNF', 868, y);
    ctx.textAlign = 'center';
  });

  game.againButton = { x: 490, y: 480, w: 300, h: 60 };
  ctx.fillStyle = '#2ec4b6';
  roundRect(ctx, 490, 480, 300, 60, 14);
  ctx.fill();
  ctx.fillStyle = '#0c1420';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('RACE AGAIN (R)', 640, 518);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('or press Esc for the menu — try the other track', 640, 576);
}

export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawGrass(ctx, game.track, game.scenery);
  drawTrack(ctx, game.track);
  for (const car of game.racers) drawCar(ctx, car);
  if (game.phase === 'menu') {
    drawMenu(ctx, game);
    return;
  }
  drawHud(ctx, game);
  if (game.phase === 'countdown') drawCountdown(ctx, game);
  if (game.phase === 'finished') drawFinish(ctx, game);
  if (game.phase === 'paused') {
    ctx.fillStyle = 'rgba(12, 10, 26, 0.6)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cfd6e4';
    ctx.fillText('Press P to keep racing', 640, 380);
  }
}
