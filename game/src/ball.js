// The ball: position, fake height (z), and the wall-bounce physics.
// One job: how the ball flies, bounces, arcs, and who owns it.
import { TUNE, COURT } from './config.js';
import { bounceBall } from './court.js';

export function makeBall() {
  return {
    x: COURT.cx, y: COURT.cy, z: 0, vz: 0,
    vx: 0, vy: 0,
    radius: TUNE.ballRadius,
    owner: null, // a player object, or null when loose
    trail: [], // recent positions for the motion trail
    spin: 0,
    noTrapFor: null, // the player who just kicked it may not re-trap it yet
    noTrapT: 0, // seconds left of that window
  };
}

export function ballSpeed(b) {
  return Math.hypot(b.vx, b.vy);
}

// Stick the ball to its owner's feet, a step ahead of them.
export function attachToOwner(b, owner) {
  b.owner = owner;
  b.x = owner.x + owner.face * 16;
  b.y = owner.y + 10;
  b.z = 0; b.vz = 0;
  b.vx = owner.vx; b.vy = owner.vy;
}

// Launch the ball loose with a velocity and an optional height arc.
// The kicker may not re-trap their own kick for 0.6 s (else a pass is
// caught again by the passer before it ever leaves their feet).
export function launch(b, vx, vy, z = 0, vz = 0, kicker = null) {
  b.owner = null;
  b.vx = vx; b.vy = vy;
  b.z = z; b.vz = vz;
  b.noTrapFor = kicker;
  b.noTrapT = kicker ? 0.6 : 0;
}

// One fixed step of ball physics. Returns 'goal-left' | 'goal-right' | null.
export function stepBall(b, dt) {
  if (b.owner) {
    attachToOwner(b, b.owner);
  } else {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // Fake height: rises, then gravity pulls it back to the roof.
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= 340 * dt;
      if (b.z <= 0) { b.z = 0; b.vz = 0; }
    }
    // Air drag + rolling friction.
    const drag = Math.max(0, 1 - TUNE.ballFriction * dt);
    b.vx *= drag;
    b.vy *= drag;
    if (ballSpeed(b) < 8) { b.vx = 0; b.vy = 0; }
    b.spin += ballSpeed(b) * dt * 0.02;
  }
  // Trail for the motion blur (only when moving fast).
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 7) b.trail.shift();
  if (b.noTrapT > 0) b.noTrapT -= dt;
  if (b.owner) return null;
  return bounceBall(b);
}

// The shadow's size and offset shrink as the ball rises (fake z).
export function ballShadow(b) {
  const lift = Math.min(1, b.z / 60);
  return {
    rx: b.radius * (1 - 0.45 * lift),
    alpha: 0.35 * (1 - 0.6 * lift),
    ox: 14 * lift,
    oy: 8 * lift,
  };
}
