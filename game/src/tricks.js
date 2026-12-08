// Tricks: the nutmeg and the rainbow flick.
// One job: the skill move (Z) — what it costs, what it does, who it beats.
import { TUNE } from './config.js';
import { launch } from './ball.js';

// Try a trick for the ball owner. Returns 'nutmeg' | 'rainbow' | null.
// Nutmeg: a defender is close ahead — the ball threads their legs, they
// stumble, and the owner bursts past. Rainbow: no one close — the ball
// lobs up and over, and the owner runs around to collect it.
export function tryTrick(sim, owner) {
  if (owner.trickCd > 0) return null;
  if (owner.stamina < TUNE.trickCost) return null;
  const foes = sim.players.filter((p) => p.team !== owner.team && p.role !== 'GK');
  let nearest = null;
  let nearestD = 1e9;
  for (const f of foes) {
    const dx = f.x - owner.x;
    const dy = f.y - owner.y;
    const d = Math.hypot(dx, dy);
    // Ahead means roughly in the owner's facing direction.
    if (Math.sign(dx) === owner.face && d < nearestD) { nearest = f; nearestD = d; }
  }
  owner.stamina -= TUNE.trickCost;
  owner.trickCd = TUNE.trickCooldown;
  const ball = sim.ball;
  if (nearest && nearestD < 48) {
    // Nutmeg: thread the ball through, stumble the defender, burst past.
    nearest.stumble = TUNE.trickStumble;
    const dir = owner.face;
    launch(ball, dir * 320, (nearest.y - owner.y) * 2, 0, 0, owner);
    owner.vx = dir * 260;
    owner.vy = (nearest.y - owner.y) * 2;
    return 'nutmeg';
  }
  // Rainbow flick: lob the ball high and forward, owner chases it.
  const dir = owner.face;
  launch(ball, dir * 240, 0, 6, 190, owner);
  owner.vx = dir * 230;
  return 'rainbow';
}
