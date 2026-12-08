// Players: who they are, what they can do, and how they move.
// One job: the roster, attributes, and per-player motion state.
import { TEAMS, FORMATION, ATTRIBUTES, TUNE, COURT } from './config.js';
import { clamp } from './random.js';

export function makePlayer(teamKey, slot, index) {
  const team = TEAMS[teamKey];
  const attr = ATTRIBUTES[slot.num];
  return {
    id: `${teamKey}#${slot.num}`,
    team: teamKey,
    num: slot.num,
    role: slot.role,
    attr,
    x: 0, y: 0, vx: 0, vy: 0,
    face: teamKey === 'gold' ? 1 : -1, // facing the goal they attack
    radius: TUNE.playerRadius,
    stamina: TUNE.staminaMax,
    speedMul: 1,
    stumble: 0, // seconds of stumble after a nutmeg / hard tackle
    tackleCd: 0,
    trickCd: 0,
    sliding: 0, // seconds left of a slide-tackle lunge
    runPhase: index * 1.7, // leg-swing phase, offset per player
    moving: false,
    hasBall: false,
  };
}

export function makeRoster() {
  const players = [];
  for (const teamKey of ['gold', 'blue']) {
    FORMATION.forEach((slot, i) => {
      players.push(makePlayer(teamKey, slot, players.length));
    });
  }
  return players;
}

// Place every player on their formation anchor (mirrored for Blue).
export function placeFormation(players) {
  for (const p of players) {
    const slot = FORMATION.find((s) => s.num === p.num);
    const fx = p.team === 'gold' ? slot.x : 1 - slot.x;
    p.x = COURT.left + fx * COURT.width;
    p.y = COURT.top + slot.y * COURT.height;
    p.vx = 0; p.vy = 0;
    p.face = p.team === 'gold' ? 1 : -1;
    p.stumble = 0; p.sliding = 0;
    p.hasBall = false;
  }
}

// Attribute-scaled walk speed: pace stars lift the base speed.
export function playerSpeed(p) {
  const pace = p.attr.pace / 5;
  let speed = TUNE.walkSpeed * (0.88 + 0.24 * pace);
  if (p.stamina < TUNE.tiredBelow) speed *= TUNE.tiredSpeedMul;
  if (p.stumble > 0) speed *= 0.45;
  return speed * p.speedMul;
}

// Attribute-scaled shot power: shot stars lift the max speed.
export function shotPower(p, charge) {
  const shot = p.attr.shot / 5;
  const base = TUNE.shootMin + (TUNE.shootMax - TUNE.shootMin) * charge;
  let power = base * (0.85 + 0.3 * shot);
  if (p.stamina < TUNE.tiredBelow) power *= TUNE.tiredShotMul;
  return power;
}

// Step one player toward (tx, ty) at a fraction of their speed (AI helper).
export function stepToward(p, tx, ty, dt, frac = 1) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.moving = false; return; }
  const speed = playerSpeed(p) * frac;
  const nx = dx / d;
  const ny = dy / d;
  p.vx += nx * TUNE.accel * dt;
  p.vy += ny * TUNE.accel * dt;
  const sp = Math.hypot(p.vx, p.vy);
  const cap = speed;
  if (sp > cap) { p.vx = (p.vx / sp) * cap; p.vy = (p.vy / sp) * cap; }
  p.face = Math.abs(nx) > 0.2 ? Math.sign(nx) : p.face;
  p.moving = true;
}

// Integrate one player's motion and drain/regen stamina.
export function stepPlayer(p, dt, sprinting) {
  if (p.sliding > 0) p.sliding -= dt;
  if (p.stumble > 0) p.stumble -= dt;
  if (p.tackleCd > 0) p.tackleCd -= dt;
  if (p.trickCd > 0) p.trickCd -= dt;
  if (sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - TUNE.sprintDrain * dt);
  } else {
    p.stamina = Math.min(TUNE.staminaMax, p.stamina + TUNE.staminaRegen * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Friction when no input is driving the player (applied by the caller via
  // damping the velocity each frame; here we just decay a little).
  const damp = Math.max(0, 1 - TUNE.friction * dt / Math.max(1, Math.hypot(p.vx, p.vy)));
  p.vx *= damp;
  p.vy *= damp;
  if (Math.hypot(p.vx, p.vy) > 12) {
    p.runPhase += dt * Math.hypot(p.vx, p.vy) * 0.055;
    p.moving = true;
  } else {
    p.moving = false;
  }
  p.x = clamp(p.x, COURT.left + p.radius, COURT.right - p.radius);
  p.y = clamp(p.y, COURT.top + p.radius, COURT.bottom - p.radius);
}
