// Rooftop court geometry: walls, goals, and the lines the ball obeys.
// One job: where the court is, what bounces, and what counts as a goal.
import { COURT, GOAL } from './config.js';

export function goalMouthTop() {
  return COURT.cy - GOAL.mouth / 2;
}

export function goalMouthBottom() {
  return COURT.cy + GOAL.mouth / 2;
}

// Is (x, y) inside the goal mouth plane on the given end? end is 'left'|'right'.
export function inMouth(y) {
  return y >= goalMouthTop() && y <= goalMouthBottom();
}

// Resolve a ball against the parapet walls. Returns 'goal-left' | 'goal-right'
// when the ball crosses a goal line inside the mouth below the bar, else null.
// The ball's z (height) is honoured: a ball above the crossbar clears the
// wall and drops back in (no goal, no out-of-bounds — street rules, play on).
export function bounceBall(ball) {
  const r = ball.radius;
  // Top / bottom parapet: always a bounce.
  if (ball.y - r < COURT.top) {
    ball.y = COURT.top + r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y + r > COURT.bottom) {
    ball.y = COURT.bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  // Left end (Gold defends it): goal if inside the mouth and under the bar.
  if (ball.x - r < COURT.left) {
    if (inMouth(ball.y) && ball.z < GOAL.barZ) return 'goal-left';
    ball.x = COURT.left + r;
    ball.vx = Math.abs(ball.vx) * 0.72;
  } else if (ball.x + r > COURT.right) {
    if (inMouth(ball.y) && ball.z < GOAL.barZ) return 'goal-right';
    ball.x = COURT.right - r;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  return null;
}

// Clamp a player inside the court (players never leave the roof).
export function clampPlayer(p) {
  const r = p.radius;
  if (p.x < COURT.left + r) p.x = COURT.left + r;
  if (p.x > COURT.right - r) p.x = COURT.right - r;
  if (p.y < COURT.top + r) p.y = COURT.top + r;
  if (p.y > COURT.bottom - r) p.y = COURT.bottom - r;
}

// The goal a team attacks: Gold attacks right, Blue attacks left.
export function attackGoalX(teamKey) {
  return teamKey === 'gold' ? COURT.right : COURT.left;
}

// The goal a team defends.
export function defendGoalX(teamKey) {
  return teamKey === 'gold' ? COURT.left : COURT.right;
}
