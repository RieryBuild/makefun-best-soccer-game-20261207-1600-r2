// Match simulation: kickoff, goals, clock, golden goal, and every touch.
// One job: the rules of the match and the state that plays it.
import { COURT, GOAL, MATCH_SECONDS, STEP, TEAMS, TUNE, FORMATION } from './config.js';
import { makeRng, clamp, dist, range } from './random.js';
import { makeRoster, placeFormation, playerSpeed, shotPower, stepPlayer, stepToward } from './roster.js';
import { makeBall, attachToOwner, launch, stepBall, ballSpeed } from './ball.js';
import { attackGoalX, defendGoalX } from './court.js';
import { tryTrick } from './tricks.js';

export function makeSim(seed = 20261208) {
  const rng = makeRng(seed);
  const players = makeRoster();
  const ball = makeBall();
  placeFormation(players);
  const gold10 = players.find((p) => p.id === 'gold#10');
  attachToOwner(ball, gold10);
  return {
    rng,
    players,
    ball,
    screen: 'title', // title | play | fulltime
    clock: MATCH_SECONDS,
    overtime: false,
    score: { gold: 0, blue: 0 },
    controlled: gold10,
    charge: 0,
    goalTimer: 0,
    lastScorer: null,
    winner: null,
    time: 0,
    passTarget: null,
    events: [], // {type, text, t} — the match feed (goal, trick, save)
    muted: false,
    graceT: 1.0, // seconds after a kickoff when the AI holds shape (no press)
  };
}

export function kickoff(sim, teamKey) {
  placeFormation(sim.players);
  const kicker = sim.players.find((p) => p.team === teamKey && p.num === 10);
  kicker.x = COURT.cx - (teamKey === 'gold' ? 26 : -26);
  kicker.y = COURT.cy;
  attachToOwner(sim.ball, kicker);
  sim.controlled = sim.players.find((p) => p.id === 'gold#10');
  sim.goalTimer = 0;
  sim.passTarget = null;
  sim.charge = 0;
  sim.graceT = 1.0; // a breath after the whistle before the press starts
}

export function setClock(sim, s) {
  sim.clock = s;
}

export function setScore(sim, g, b) {
  sim.score.gold = g;
  sim.score.blue = b;
}

// --- passing ---

function scorePassTarget(sim, passer, mate) {
  const gx = attackGoalX(passer.team);
  const forward = passer.team === 'gold' ? mate.x - passer.x : passer.x - mate.x;
  const d = dist(passer.x, passer.y, mate.x, mate.y);
  let openness = 1e9;
  for (const foe of sim.players) {
    if (foe.team === passer.team) continue;
    openness = Math.min(openness, dist(mate.x, mate.y, foe.x, foe.y));
  }
  // Prefer forward, open, and not-too-far teammates. The keeper is a last resort.
  let score = forward * 1.4 + openness * 1.1 - d * 0.55;
  if (mate.role === 'GK') score -= 220;
  return score;
}

export function pickPassTarget(sim, passer) {
  let best = null;
  let bestScore = -1e9;
  for (const mate of sim.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const s = scorePassTarget(sim, passer, mate);
    if (s > bestScore) { bestScore = s; best = mate; }
  }
  return best;
}

function doPass(sim, passer, target) {
  const lead = TUNE.passLead;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - sim.ball.x;
  const dy = ty - sim.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = TUNE.passSpeed * (0.85 + 0.3 * (passer.attr.pass / 5));
  launch(sim.ball, (dx / d) * speed, (dy / d) * speed, 0, 0, passer);
  sim.passTarget = target;
  // Control follows the ball to the receiver so the player can run onto it.
  if (passer.team === 'gold') sim.controlled = target;
  return target;
}

function doMousePass(sim, passer, point) {
  // Pass toward the clicked point, favouring the teammate nearest it.
  let best = null;
  let bestD = 1e9;
  for (const mate of sim.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const d = dist(mate.x, mate.y, point.x, point.y);
    if (d < bestD) { bestD = d; best = mate; }
  }
  if (best && bestD < 190) return doPass(sim, passer, best);
  const dx = point.x - sim.ball.x;
  const dy = point.y - sim.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  launch(sim.ball, (dx / d) * TUNE.passSpeed, (dy / d) * TUNE.passSpeed, 0, 0, passer);
  sim.passTarget = null;
  return null;
}

// --- shooting ---

function doShoot(sim, shooter, charge) {
  const gx = attackGoalX(shooter.team);
  const gy = COURT.cy;
  // Aim for the far corner: above centre aims low, below centre aims high.
  const aimY = shooter.y < COURT.cy ? gy + 44 : gy - 44;
  const dx = gx - shooter.x;
  const dy = aimY - shooter.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = shotPower(shooter, charge);
  const spread = range(sim.rng, -0.05, 0.05);
  const ang = Math.atan2(dy, dx) + spread;
  const vz = 30 + charge * 120; // a full charge chips over the keeper's hands
  launch(sim.ball, Math.cos(ang) * speed, Math.sin(ang) * speed, 2, vz, shooter);
  sim.charge = 0;
}

// --- tackling ---

function tryTackle(sim, tackler) {
  if (tackler.tackleCd > 0) return;
  tackler.tackleCd = TUNE.tackleCooldown;
  tackler.sliding = 0.45;
  const dir = { x: tackler.face, y: 0 };
  // Lunge in the direction the tackler is moving, else their facing.
  const moving = Math.hypot(tackler.vx, tackler.vy) > 30;
  const lx = moving ? tackler.vx / Math.hypot(tackler.vx, tackler.vy) : dir.x;
  const ly = moving ? tackler.vy / Math.hypot(tackler.vx, tackler.vy) : 0;
  tackler.vx = lx * TUNE.tackleLunge;
  tackler.vy = ly * TUNE.tackleLunge;
}

function tackleContact(sim) {
  const ball = sim.ball;
  if (!ball.owner) return;
  const carrier = ball.owner;
  for (const p of sim.players) {
    if (p.team === carrier.team) continue;
    if (p.sliding <= 0) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < TUNE.tackleRange + 6) {
      // Poke the ball loose, carrier stumbles.
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      launch(ball, (dx / d) * 260 + range(sim.rng, -60, 60), (dy / d) * 260 + range(sim.rng, -60, 60), 0, 0, p);
      carrier.stumble = 0.45;
      p.sliding = 0;
      sim.events.push({ type: 'tackle', text: `${p.id} wins it back`, t: sim.time });
    }
  }
}

// --- keeper ---

function stepKeeper(sim, gk, dt) {
  const gx = defendGoalX(gk.team);
  const face = gk.team === 'gold' ? 1 : -1;
  const ball = sim.ball;
  const ballD = dist(ball.x, ball.y, gx, COURT.cy);
  const comeOut = Math.min(TUNE.gkRange, ballD * 0.12);
  const tx = gx + face * (8 + comeOut);
  const ty = clamp(COURT.cy + (ball.y - COURT.cy) * 0.55, COURT.cy - GOAL.mouth / 2 + 8, COURT.cy + GOAL.mouth / 2 - 8);
  stepToward(gk, tx, ty, dt, 1.05);
}

// A low, fast ball near the keeper gets parried away from goal.
function keeperSave(sim, gk) {
  const ball = sim.ball;
  if (ball.owner) return false;
  if (ball.z >= TUNE.gkSaveZ) return false; // too high — over the keeper's hands
  if (dist(gk.x, gk.y, ball.x, ball.y) > TUNE.gkSaveReach + ball.radius) return false;
  // Only save balls travelling toward this keeper's goal.
  const towardGoal = gk.team === 'gold' ? ball.vx < -40 : ball.vx > 40;
  if (!towardGoal && ballSpeed(ball) < 120) return false;
  const dx = ball.x - gk.x;
  const dy = ball.y - gk.y;
  const d = Math.hypot(dx, dy) || 1;
  const out = gk.team === 'gold' ? 1 : -1;
  launch(ball, out * 300 + (dx / d) * 120, (dy / d) * 260 + range(sim.rng, -80, 80), 0, 0, gk);
  sim.events.push({ type: 'save', text: `${gk.id} parries it away`, t: sim.time });
  return true;
}

// --- trapping / blocking a loose ball ---

function trapBall(sim) {
  const ball = sim.ball;
  if (ball.owner) return;
  if (ball.z > 14) return; // too high to trap
  const speed = ballSpeed(ball);
  for (const p of sim.players) {
    if (p === ball.noTrapFor && ball.noTrapT > 0) continue; // the kicker may not re-trap yet
    if (dist(p.x, p.y, ball.x, ball.y) > p.radius + ball.radius + 4) continue;
    if (speed < 420) {
      attachToOwner(ball, p);
      if (p.team === 'gold') sim.controlled = p;
      sim.passTarget = null;
      return;
    }
    // A fast ball blocks off the player instead of being trapped.
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * speed * 0.55;
    ball.vy = (dy / d) * speed * 0.55;
    p.stumble = Math.max(p.stumble, 0.25);
    return;
  }
}

// --- goals ---

function onGoal(sim, side) {
  // side is the goal that was scored in: 'goal-right' means Gold scored.
  const scoringTeam = side === 'goal-right' ? 'gold' : 'blue';
  sim.score[scoringTeam] += 1;
  const scorer = sim.ball.owner;
  sim.lastScorer = scorer ? scorer.id : `${scoringTeam} #10`;
  sim.events.push({ type: 'goal', text: `GOAL — ${sim.lastScorer}`, t: sim.time });
  if (sim.overtime) {
    // Golden goal ends the match at once.
    sim.winner = scoringTeam;
    sim.screen = 'fulltime';
    sim.goalTimer = 0;
    return;
  }
  sim.goalTimer = TUNE.goalCelebrate;
}

// --- AI ---

function nearestGoldToBall(sim) {
  let best = null;
  let bestD = 1e9;
  for (const p of sim.players) {
    if (p.team !== 'gold') continue;
    const d = dist(p.x, p.y, sim.ball.x, sim.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function stepAI(sim, p, dt) {
  const ball = sim.ball;
  const gx = attackGoalX(p.team);
  const dgx = defendGoalX(p.team);
  if (p.role === 'GK') { stepKeeper(sim, p, dt); return; }
  // Kickoff grace: hold shape, do not press or tackle, for a breath.
  if (sim.graceT > 0) {
    const slot = FORMATION.find((s) => s.num === p.num);
    const fx = p.team === 'gold' ? slot.x : 1 - slot.x;
    stepToward(p, COURT.left + fx * COURT.width, COURT.top + slot.y * COURT.height, dt, 0.7);
    return;
  }
  const hasBall = ball.owner && ball.owner.team === p.team;
  const foesHaveIt = ball.owner && ball.owner.team !== p.team;
  if (hasBall) {
    if (ball.owner === p) {
      // Carrier: dribble at goal, pass if pressed, shoot in range.
      const goalD = dist(p.x, p.y, gx, COURT.cy);
      const nearestFoe = nearestFoeTo(sim, p);
      const pressed = nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) < 55;
      if (goalD < 300 && Math.abs(p.y - COURT.cy) < 190) {
        // Shoot: a charged finish at the far corner.
        const charge = 0.55 + sim.rng() * 0.45;
        doShoot(sim, p, charge);
        return;
      }
      if (pressed) {
        const mate = pickPassTarget(sim, p);
        if (mate) { doPass(sim, p, mate); return; }
      }
      // Dribble: at the goal, weaving away from the nearest foe.
      let ty = COURT.cy + (p.y < COURT.cy ? 60 : -60);
      if (nearestFoe) ty = p.y + (p.y < nearestFoe.y ? -70 : 70);
      ty = clamp(ty, COURT.top + 30, COURT.bottom - 30);
      stepToward(p, gx, ty, dt, 0.95);
    } else {
      // Off the ball: run into open space ahead of the carrier.
      const carrier = ball.owner;
      const ahead = p.team === 'gold' ? 1 : -1;
      const tx = clamp(carrier.x + ahead * 190, COURT.left + 40, COURT.right - 40);
      const ty = clamp(COURT.cy + (p.y < COURT.cy ? -120 : 120), COURT.top + 30, COURT.bottom - 30);
      stepToward(p, tx, ty, dt, 0.9);
    }
    return;
  }
  if (foesHaveIt) {
    const carrier = ball.owner;
    const nearest = nearestTeammateTo(sim, p.team, carrier.x, carrier.y);
    if (nearest === p) {
      // Press the carrier, tackle when close.
      stepToward(p, carrier.x, carrier.y, dt, TUNE.pressSpeed);
      if (dist(p.x, p.y, carrier.x, carrier.y) < 42 && p.tackleCd <= 0) {
        tryTackle(sim, p);
      }
    } else {
      // Cover goal-side, between the carrier and our goal.
      const tx = (carrier.x + dgx) / 2;
      const ty = clamp((carrier.y + COURT.cy) / 2, COURT.top + 30, COURT.bottom - 30);
      stepToward(p, tx, ty, dt, 0.9);
    }
    return;
  }
  // Loose ball: the nearest of our team chases it, the other holds shape.
  const target = sim.passTarget && sim.passTarget.team === p.team ? sim.passTarget : null;
  if (target === p || nearestTeammateTo(sim, p.team, ball.x, ball.y) === p) {
    stepToward(p, ball.x, ball.y, dt, 1);
  } else {
    const slot = FORMATION.find((s) => s.num === p.num);
    const fx = p.team === 'gold' ? slot.x : 1 - slot.x;
    stepToward(p, COURT.left + fx * COURT.width, COURT.top + slot.y * COURT.height, dt, 0.7);
  }
}

function nearestFoeTo(sim, p) {
  let best = null;
  let bestD = 1e9;
  for (const f of sim.players) {
    if (f.team === p.team) continue;
    const d = dist(p.x, p.y, f.x, f.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

function nearestTeammateTo(sim, team, x, y) {
  let best = null;
  let bestD = 1e9;
  for (const p of sim.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Separate overlapping players so nobody stacks.
function separatePlayers(sim) {
  const ps = sim.players;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// --- the main step ---

export function stepSim(sim, input, dt) {
  sim.time += dt;
  if (sim.screen === 'title') {
    if (input.enter) {
      kickoff(sim, 'gold');
      sim.screen = 'play';
      sim.score = { gold: 0, blue: 0 };
      sim.clock = MATCH_SECONDS;
      sim.overtime = false;
      sim.winner = null;
      sim.events = [];
    }
    // Idle attract: the ball sits at centre, players hold formation.
    return;
  }
  if (sim.screen === 'fulltime') {
    if (input.enter) {
      sim.screen = 'title';
      sim.score = { gold: 0, blue: 0 };
      sim.clock = MATCH_SECONDS;
      sim.overtime = false;
      sim.winner = null;
      sim.events = [];
      placeFormation(sim.players);
      const gold10 = sim.players.find((p) => p.id === 'gold#10');
      attachToOwner(sim.ball, gold10);
      sim.controlled = gold10;
    }
    return;
  }
  // screen === 'play'
  if (sim.graceT > 0) sim.graceT -= dt;
  if (sim.goalTimer > 0) {
    sim.goalTimer -= dt;
    // Celebration: everyone bounces a little; the ball stays put.
    for (const p of sim.players) {
      p.runPhase += dt * 6;
    }
    if (sim.goalTimer <= 0) {
      const conceded = sim.lastScorer && sim.lastScorer.startsWith('gold') ? 'blue' : 'gold';
      kickoff(sim, conceded);
    }
    return;
  }

  // Clock.
  sim.clock -= dt;
  if (sim.clock <= 0) {
    if (sim.score.gold === sim.score.blue && !sim.overtime) {
      sim.overtime = true;
      sim.clock = 0;
      sim.events.push({ type: 'ot', text: 'GOLDEN GOAL — next goal wins', t: sim.time });
    } else if (sim.score.gold !== sim.score.blue) {
      sim.winner = sim.score.gold > sim.score.blue ? 'gold' : 'blue';
      sim.screen = 'fulltime';
      return;
    }
  }

  const ctrl = sim.controlled;
  const hasBall = sim.ball.owner === ctrl;
  const sprinting = input.sprint && (input.up || input.down || input.left || input.right);

  // --- the controlled player (Gold) ---
  if (hasBall) {
    // Charge the shot while C is held.
    if (input.shootHeld) {
      sim.charge = Math.min(1, sim.charge + dt / TUNE.shootChargeTime);
    }
  }
  // Move.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    const speed = playerSpeed(ctrl) * (sprinting ? TUNE.sprintMul : 1) * (hasBall ? 0.92 : 1);
    ctrl.vx += mx * TUNE.accel * dt;
    ctrl.vy += my * TUNE.accel * dt;
    const sp = Math.hypot(ctrl.vx, ctrl.vy);
    if (sp > speed) { ctrl.vx = (ctrl.vx / sp) * speed; ctrl.vy = (ctrl.vy / sp) * speed; }
    if (Math.abs(mx) > 0.2) ctrl.face = Math.sign(mx);
    ctrl.moving = true;
  }
  // Intents.
  if (input.pass && hasBall) {
    const target = pickPassTarget(sim, ctrl);
    if (target) doPass(sim, ctrl, target);
  }
  if (input.mousePass && hasBall) {
    doMousePass(sim, ctrl, input.mousePass);
  }
  if (input.shootReleased && hasBall && sim.charge > 0.05) {
    doShoot(sim, ctrl, sim.charge);
  }
  if (input.shootReleased) sim.charge = 0;
  if (input.tackle && !hasBall) tryTackle(sim, ctrl);
  if (input.trick && hasBall) {
    const trick = tryTrick(sim, ctrl);
    if (trick) sim.events.push({ type: 'trick', text: `${ctrl.id} — ${trick}!`, t: sim.time });
  }
  stepPlayer(ctrl, dt, sprinting);

  // --- everyone else runs on AI ---
  for (const p of sim.players) {
    if (p === ctrl) continue;
    stepAI(sim, p, dt);
    stepPlayer(p, dt, false);
  }

  // Tackle contact, keeper saves, traps, then the ball.
  tackleContact(sim);
  for (const p of sim.players) {
    if (p.role === 'GK') keeperSave(sim, p);
  }
  trapBall(sim);
  const goal = stepBall(sim.ball, dt);
  if (goal) {
    onGoal(sim, goal);
    return;
  }
  // If Gold lost the ball, control the nearest Gold player to it.
  if (!sim.ball.owner || sim.ball.owner.team !== 'gold') {
    const nearest = nearestGoldToBall(sim);
    if (nearest && nearest !== sim.controlled) sim.controlled = nearest;
  } else if (sim.ball.owner.team === 'gold' && sim.ball.owner !== sim.controlled) {
    // A Gold teammate trapped it — control follows.
    sim.controlled = sim.ball.owner;
  }
  separatePlayers(sim);
}

export { STEP };
