// Rooftop Cup — Sunset Street Soccer: tuning, teams, palette, court geometry.
// One job: every number the game balances on lives here, nowhere else.
export const VIEW = { width: 1280, height: 720 };

// The rooftop court sits inside the parapet: sky above, street below.
export const COURT = {
  left: 110, top: 168, right: 1170, bottom: 552,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get cx() { return (this.left + this.right) / 2; },
  get cy() { return (this.top + this.bottom) / 2; },
};

export const GOAL = { depth: 26, mouth: 132, barZ: 40 }; // mouth height px, crossbar height (fake z)
export const MATCH_SECONDS = 120; // one 2:00 period, clock counts down; tie goes to golden goal
export const STEP = 1 / 60; // fixed simulation step

export const TEAMS = {
  gold: {
    key: 'gold', name: 'GOLD ROOF', short: 'GLD', home: true,
    shirt: '#f5a623', shorts: '#3a2a18', socks: '#f5a623', skin: '#8a5a3b',
    gkShirt: '#ff5da2', number: '#3a2a18',
  },
  blue: {
    key: 'blue', name: 'BLUE SKY', short: 'BLU', home: false,
    shirt: '#2563eb', shorts: '#f8fafc', socks: '#2563eb', skin: '#e8b98a',
    gkShirt: '#a3e635', number: '#ffffff',
  },
};

// Formation anchors, as fractions of the court (attacking right for Gold,
// left for Blue). Roles: GK, DF, FW. The FW wears #10 and starts with the ball.
export const FORMATION = [
  { role: 'GK', x: 0.055, y: 0.50, num: 1 },
  { role: 'DF', x: 0.30, y: 0.30, num: 4 },
  { role: 'FW', x: 0.46, y: 0.66, num: 10 },
];

// Player attributes, stars 1-5. The #10 is the playmaker; the #4 is the runner.
export const ATTRIBUTES = {
  1: { pace: 2, shot: 1, pass: 3, label: 'Reflex 5' },
  4: { pace: 4, shot: 3, pass: 4, label: 'Pace 4 · Shot 3 · Pass 4' },
  10: { pace: 4, shot: 5, pass: 5, label: 'Pace 4 · Shot 5 · Pass 5' },
};

export const TUNE = {
  walkSpeed: 205,
  sprintMul: 1.45,
  accel: 1600,
  friction: 950,
  staminaMax: 100,
  sprintDrain: 24, // per second while sprinting
  staminaRegen: 14, // per second while not sprinting
  trickCost: 18, // stamina spent on a trick
  tiredBelow: 25, // below this: slower + weaker shots
  tiredSpeedMul: 0.78,
  tiredShotMul: 0.7,
  passSpeed: 430,
  passLead: 0.55, // seconds of the receiver's motion led
  shootMin: 300, shootMax: 700, // charged shot speed
  shootChargeTime: 0.9, // seconds to full charge
  shotArc: 55, // max ball height (fake z) on a full-power shot
  gkSaveZ: 20, // a shot must rise above this to beat the keeper's hands
  ballFriction: 0.5, // ball decel per second (fraction)
  ballRadius: 9,
  playerRadius: 14,
  tackleRange: 32,
  tackleCooldown: 0.8,
  tackleLunge: 420, // burst speed on a slide tackle
  pressSpeed: 1.07, // defenders press slightly faster than walk
  gkRange: 52, // how far the keeper comes off the line
  gkSaveReach: 30, // keeper's save radius
  goalCelebrate: 3.2, // seconds of the goal celebration
  kickoffPause: 0.9,
  trickCooldown: 2.5,
  trickStumble: 0.7, // seconds a nutmegged defender stumbles
  wallRestitution: 0.72, // ball keeps this much speed off the parapet
};

// Sunset palette: one mood, committed — low sun, pink sky, warm terracotta.
export const PALETTE = {
  skyTop: '#2b1a4d', skyMid: '#b83a6b', skyLow: '#ff7e2e',
  sunCore: '#ffd97a', sunGlow: 'rgba(255,150,60,0.55)',
  skylineFar: '#5a3a72', skylineNear: '#33204d',
  windowLit: '#ffd97a', windowDark: 'rgba(255,217,122,0.18)',
  parapet: '#7a4a35', parapetTop: '#9c6248', parapetLine: 'rgba(255,220,180,0.35)',
  courtA: '#a06548', courtB: '#96604a', courtLine: 'rgba(255,246,230,0.92)',
  courtTint: 'rgba(255,120,50,0.10)',
  stringLight: '#ffd97a',
  hudBg: 'rgba(24,10,32,0.82)', hudLine: 'rgba(255,255,255,0.25)',
  text: '#ffffff', muted: 'rgba(255,255,255,0.65)',
  accent: '#ffd97a',
};
