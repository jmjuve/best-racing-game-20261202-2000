// Sunset Sprint: configuration — the two tracks, the three cars and the race rules.
// Everything a designer would tune lives here; nothing here draws or simulates.

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 4;
export const TRACK_HALF_WIDTH = 46;
export const KMH_PER_PX_S = 0.55;

// A track is a closed loop of control points; track.js turns them into a smooth
// centreline with Catmull-Rom splines. Points are in world pixels, clockwise.
export const TRACKS = [
  {
    id: 'ember',
    name: 'Ember Circuit',
    blurb: 'Fast sweepers, a hairpin, one long straight.',
    controlPoints: [
      [250, 580], [980, 580], [1120, 520], [1150, 350], [1080, 220],
      [880, 150], [700, 185], [560, 110], [380, 140], [200, 220],
      [140, 380], [180, 520],
    ],
    sky: '#2b1d3a',
    grassA: '#3d7a37',
    grassB: '#35702f',
    runoff: '#c9a35c',
  },
  {
    id: 'harbor',
    name: 'Harbor Loop',
    blurb: 'Tight and twisty — braking wins races here.',
    controlPoints: [
      [300, 560], [900, 560], [1060, 470], [1120, 300], [1000, 180],
      [760, 140], [620, 250], [480, 150], [280, 180], [160, 300],
      [190, 470], [255, 545],
    ],
    sky: '#14283d',
    grassA: '#2f6b4f',
    grassB: '#296046',
    runoff: '#b8b0a0',
  },
];

// Cars the player can pick on the title screen. Rivals drive the other shells.
export const CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    blurb: 'Balanced — quick everywhere.',
    color: '#e63946',
    dark: '#8f1d27',
    number: 7,
    topSpeed: 430,
    accel: 300,
    grip: 1.0,
    body: 'coupe',
  },
  {
    id: 'vortex',
    name: 'Vortex F1',
    blurb: 'Fastest top speed, lazy off the line.',
    color: '#2ec4b6',
    dark: '#14655e',
    number: 12,
    topSpeed: 472,
    accel: 258,
    grip: 1.06,
    body: 'openwheel',
  },
  {
    id: 'badger',
    name: 'Badger Hatch',
    blurb: 'Rocket acceleration, lower top speed.',
    color: '#ff9f1c',
    dark: '#9a5c05',
    number: 23,
    topSpeed: 398,
    accel: 348,
    grip: 0.96,
    body: 'hatch',
  },
];

// The fourth shell, driven only by a rival.
export const RIVAL_SHELL = {
  id: 'falcon',
  name: 'Falcon',
  color: '#7b5cff',
  dark: '#3d2a8f',
  number: 44,
  topSpeed: 438,
  accel: 292,
  grip: 1.0,
  body: 'coupe',
};

// Rival driver personalities: skill scales their cornering speed, offset is their
// preferred line across the track, aggression their rubber-band strength.
export const RIVAL_DRIVERS = [
  { name: 'MIRA', skill: 0.97, offset: -14, aggression: 0.5 },
  { name: 'KAI', skill: 0.93, offset: 12, aggression: 0.7 },
  { name: 'SABLE', skill: 0.90, offset: 0, aggression: 0.9 },
];

export const COUNTDOWN_SECONDS = 3;
