// Rendering: the sunset sky, the skyline, the rooftop court, and every frame.
// One job: draw the game — nothing here changes the rules.
import { VIEW, COURT, GOAL, PALETTE, TEAMS, TUNE } from './config.js';
import { ballShadow } from './ball.js';
import { goalMouthTop, goalMouthBottom } from './court.js';

// --- pre-rendered court texture (speckled terracotta, drawn once) ---
let courtCanvas = null;
function getCourtTexture() {
  if (courtCanvas) return courtCanvas;
  courtCanvas = document.createElement('canvas');
  courtCanvas.width = COURT.width;
  courtCanvas.height = COURT.height;
  const g = courtCanvas.getContext('2d');
  g.fillStyle = PALETTE.courtA;
  g.fillRect(0, 0, COURT.width, COURT.height);
  // Mow stripes, warm alternating bands.
  for (let i = 0; i < 8; i += 1) {
    if (i % 2 === 0) continue;
    g.fillStyle = PALETTE.courtB;
    g.fillRect((COURT.width / 8) * i, 0, COURT.width / 8, COURT.height);
  }
  // Speckle: deterministic pseudo-random dots (seeded by index, not Math.random).
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 2600; i += 1) {
    const x = rnd() * COURT.width;
    const y = rnd() * COURT.height;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,220,180,0.05)' : 'rgba(60,20,10,0.06)';
    g.fillRect(x, y, 2, 2);
  }
  // Warm sun tint wash.
  g.fillStyle = PALETTE.courtTint;
  g.fillRect(0, 0, COURT.width, COURT.height);
  return courtCanvas;
}

// --- confetti (spawned on goals and on the trophy) ---
let confetti = [];
function spawnConfetti(x, y, n, colors) {
  for (let i = 0; i < n; i += 1) {
    confetti.push({
      x: x + (Math.random() - 0.5) * 420,
      y: y - Math.random() * 60,
      vx: (Math.random() - 0.5) * 160,
      vy: 60 + Math.random() * 140,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      w: 5 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 2.6 + Math.random() * 1.2,
    });
  }
}
const CONFETTI_COLORS = ['#ffd97a', '#ff5da2', '#7dd3fc', '#a3e635', '#ffffff'];

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, 300);
  // Low sun, left of centre, with a soft glow.
  const sunX = 300;
  const sunY = 205;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // Slow clouds.
  ctx.fillStyle = 'rgba(255,190,160,0.20)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((time * 6 + i * 470) % 1500) - 120;
    const cy = 60 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, cy + 6, 60, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(ctx) {
  // Far layer: hazy, lighter.
  ctx.fillStyle = PALETTE.skylineFar;
  const far = [[0, 150, 90, 120], [95, 120, 70, 150], [170, 160, 110, 110], [285, 130, 80, 140], [370, 150, 100, 120], [475, 110, 60, 160], [540, 150, 120, 120], [665, 125, 75, 145], [745, 155, 110, 115], [860, 120, 70, 150], [935, 150, 100, 120], [1040, 130, 80, 140], [1125, 155, 90, 115], [1220, 140, 60, 130]];
  for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, h);
  // Near layer: darker, with lit windows.
  ctx.fillStyle = PALETTE.skylineNear;
  const near = [[20, 190, 110, 80], [150, 205, 80, 65], [250, 185, 120, 85], [390, 200, 90, 70], [500, 180, 70, 90], [590, 205, 110, 65], [720, 190, 80, 80], [820, 200, 120, 70], [960, 185, 80, 85], [1060, 200, 100, 70], [1180, 190, 100, 80]];
  for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, h);
  // Lit windows on the near layer (a few, warm).
  ctx.fillStyle = PALETTE.windowLit;
  let s = 987654;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (const [x, y, w, h] of near) {
    for (let wy = y + 10; wy < y + h - 8; wy += 18) {
      for (let wx = x + 10; wx < x + w - 8; wx += 18) {
        if (rnd() > 0.55) ctx.fillRect(wx, wy, 7, 9);
      }
    }
  }
  // Water tower on the right, crane on the left.
  ctx.fillStyle = PALETTE.skylineNear;
  ctx.fillRect(1150, 150, 8, 44);
  ctx.fillRect(1140, 150, 28, 6);
  ctx.beginPath();
  ctx.ellipse(1154, 138, 20, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(60, 170, 6, 40);
  ctx.fillRect(60, 168, 90, 5);
  ctx.fillRect(140, 168, 4, 26);
}

function drawRoof(ctx, sim) {
  // Parapet: the wall around the court, with a lighter coping.
  ctx.fillStyle = PALETTE.parapet;
  ctx.fillRect(0, COURT.top - 26, VIEW.width, 26);
  ctx.fillRect(0, COURT.bottom, VIEW.width, VIEW.height - COURT.bottom);
  ctx.fillStyle = PALETTE.parapetTop;
  ctx.fillRect(0, COURT.top - 26, VIEW.width, 7);
  ctx.fillRect(0, COURT.bottom, VIEW.width, 7);
  // Brick seams on the parapet.
  ctx.fillStyle = PALETTE.parapetLine;
  for (let x = 20; x < VIEW.width; x += 46) {
    ctx.fillRect(x, COURT.top - 19, 2, 19);
    ctx.fillRect(x, COURT.bottom + 7, 2, 16);
  }
  // String lights along the top parapet: a sagging line of warm bulbs.
  ctx.strokeStyle = 'rgba(40,16,30,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.width; x += 10) {
    const y = COURT.top - 52 + Math.sin((x / VIEW.width) * Math.PI * 5) * 7 + 10;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (let x = 24; x < VIEW.width; x += 48) {
    const y = COURT.top - 52 + Math.sin((x / VIEW.width) * Math.PI * 5) * 7 + 10;
    const flicker = 0.75 + 0.25 * Math.sin(sim.time * 3 + x);
    ctx.fillStyle = `rgba(255,217,122,${flicker})`;
    ctx.beginPath();
    ctx.arc(x, y + 5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // AC units + vent pipes at the corners, outside the court.
  ctx.fillStyle = '#5a3a4d';
  ctx.fillRect(18, COURT.bottom + 26, 64, 34);
  ctx.fillRect(VIEW.width - 82, COURT.bottom + 26, 64, 34);
  ctx.fillStyle = '#7a5468';
  ctx.fillRect(28, COURT.bottom + 34, 44, 4);
  ctx.fillRect(30, COURT.bottom + 44, 40, 4);
  ctx.fillStyle = '#4a3040';
  ctx.beginPath();
  ctx.arc(60, COURT.top - 44, 10, 0, Math.PI * 2);
  ctx.arc(1220, COURT.top - 44, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawCourt(ctx) {
  ctx.drawImage(getCourtTexture(), COURT.left, COURT.top);
  ctx.strokeStyle = PALETTE.courtLine;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(COURT.left, COURT.top, COURT.width, COURT.height);
  // Halfway line + centre circle.
  ctx.beginPath();
  ctx.moveTo(COURT.cx, COURT.top);
  ctx.lineTo(COURT.cx, COURT.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(COURT.cx, COURT.cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  // Centre spot.
  ctx.fillStyle = PALETTE.courtLine;
  ctx.beginPath();
  ctx.arc(COURT.cx, COURT.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(COURT.left, COURT.cy - 88, 92, 176);
  ctx.strokeRect(COURT.right - 92, COURT.cy - 88, 92, 176);
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [COURT.left, COURT.top, 0], [COURT.right, COURT.top, Math.PI / 2],
    [COURT.right, COURT.bottom, Math.PI], [COURT.left, COURT.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // Centre-circle monogram: a clean gold "RC" mark, not a faint watermark.
  ctx.save();
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RC', COURT.cx, COURT.cy);
  ctx.restore();
}

function drawGoals(ctx) {
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? COURT.left : COURT.right;
    const dir = side === 'left' ? -1 : 1;
    // Net: a translucent box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(gx + (dir < 0 ? -GOAL.depth : 0), top, GOAL.depth, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = top + 10; y < bottom; y += 12) {
      ctx.beginPath();
      ctx.moveTo(gx + (dir < 0 ? -GOAL.depth : 0), y);
      ctx.lineTo(gx + (dir < 0 ? 0 : GOAL.depth), y);
      ctx.stroke();
    }
    for (let x = 0; x <= GOAL.depth; x += 9) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * x, top);
      ctx.lineTo(gx + dir * x, bottom);
      ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + dir * 8, top);
    ctx.moveTo(gx, bottom);
    ctx.lineTo(gx + dir * 8, bottom);
    ctx.stroke();
  }
}

function drawCrowd(ctx, sim) {
  // Spectators along the top parapet, bobbing — they jump when a goal goes in.
  const jumping = sim.goalTimer > 0 || (sim.screen === 'fulltime' && sim.winner === 'gold');
  const jump = jumping ? Math.abs(Math.sin(sim.time * 9)) * 10 : Math.sin(sim.time * 1.4) * 1.5;
  const colors = ['#ffd97a', '#ff5da2', '#7dd3fc', '#a3e635', '#f8fafc', '#f5a623'];
  for (let i = 0; i < 26; i += 1) {
    const x = 30 + i * 48 + (i % 2 === 0 ? 8 : -6);
    const y = COURT.top - 30 - jump * (i % 3 === 0 ? 1 : 0.4);
    ctx.fillStyle = '#241430';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x, y - 13, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, sim) {
  const team = TEAMS[p.team];
  // Long sunset shadow, stretching right.
  ctx.fillStyle = 'rgba(40,10,20,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 16, p.y + 13, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Active-player ring.
  if (sim.controlled === p && sim.screen === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 20, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina arc around the ring.
    ctx.strokeStyle = p.stamina < TUNE.tiredBelow ? '#ff5d5d' : '#ffd97a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 20, 8, 0, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
  const swing = p.moving ? Math.sin(p.runPhase) * 6 : 0;
  const legColor = team.shorts;
  const sockColor = team.socks;
  // Legs (two tapered shapes, swinging when running).
  ctx.strokeStyle = sockColor;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 3, p.y + 2);
  ctx.lineTo(p.x - 3 + swing, p.y + 13);
  ctx.moveTo(p.x + 3, p.y + 2);
  ctx.lineTo(p.x + 3 - swing, p.y + 13);
  ctx.stroke();
  // Torso: a rounded capsule in the shirt colour.
  const shirt = p.role === 'GK' ? team.gkShirt : team.shirt;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 6, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = p.role === 'GK' ? '#1a2b12' : team.number;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y - 6);
  // Head + hair, offset toward the facing direction.
  const hx = p.x + p.face * 3;
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(hx, p.y - 24, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(hx, p.y - 26, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  // Arms.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x - 9, p.y - 12);
  ctx.lineTo(p.x - 12, p.y - 2 - swing);
  ctx.moveTo(p.x + 9, p.y - 12);
  ctx.lineTo(p.x + 12, p.y - 2 + swing);
  ctx.stroke();
  // Slide-tackle dust.
  if (p.sliding > 0) {
    ctx.fillStyle = 'rgba(255,240,210,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x - p.face * 10, p.y + 10, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const sh = ballShadow(ball);
  // Shadow on the roof, shrinking as the ball rises.
  ctx.fillStyle = `rgba(40,10,20,${sh.alpha})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + sh.ox, ball.y + sh.oy + 8, sh.rx, sh.rx * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail.
  for (let i = 0; i < ball.trail.length; i += 1) {
    const t = ball.trail[i];
    const a = (i / ball.trail.length) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, ball.radius * (0.4 + 0.5 * (i / ball.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  // The ball: white with dark patches, glowing at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  ctx.save();
  if (speed > 240) {
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  // Dark outline so the white ball reads against the pale court.
  ctx.strokeStyle = 'rgba(31,41,55,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(ball.x - 3, ball.y - ball.z - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 4, ball.y - ball.z + 3, 2.2, 0, Math.PI * 2);
  ctx.arc(ball.x + 2, ball.y - ball.z - 5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, dt) {
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const c = confetti[i];
    c.life -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.rot += c.vr * dt;
    if (c.life <= 0 || c.y > VIEW.height + 10) { confetti.splice(i, 1); continue; }
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

function drawHUD(ctx, sim) {
  // Scoreboard pill, top centre.
  const s = sim.score;
  ctx.fillStyle = PALETTE.hudBg;
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1;
  roundRect(ctx, VIEW.width / 2 - 210, 12, 420, 46, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const clockText = sim.overtime ? 'OT' : `${Math.floor(sim.clock / 60)}:${String(Math.floor(sim.clock % 60)).padStart(2, '0')}`;
  ctx.fillText(`GLD  ${s.gold} — ${s.blue}  BLU`, VIEW.width / 2 - 52, 35);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockText, VIEW.width / 2 + 158, 35);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('CUP FINAL', VIEW.width / 2 + 158, 52);
  if (sim.overtime) {
    ctx.fillStyle = '#ff5da2';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('GOLDEN GOAL', VIEW.width / 2, 70);
  }
  // Shot-charge bar above the controlled player.
  if (sim.charge > 0.05 && sim.screen === 'play') {
    const p = sim.controlled;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 22, p.y - 46, 44, 7);
    ctx.fillStyle = sim.charge > 0.85 ? '#ff5da2' : '#ffd97a';
    ctx.fillRect(p.x - 21, p.y - 45, 42 * sim.charge, 5);
  }
  // Controls hint, bottom left.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Shift sprint · X pass · hold C shoot · V tackle · Z trick · click pass · M mute', 16, VIEW.height - 14);
  // Trick cooldown, bottom right.
  const ctrl = sim.controlled;
  const cd = ctrl ? ctrl.trickCd / TUNE.trickCooldown : 0;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText(`TRICK ${cd > 0 ? '…' : 'READY (Z)'}`, VIEW.width - 16, VIEW.height - 14);
  if (sim.muted) {
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText('MUTED', VIEW.width - 16, VIEW.height - 32);
  }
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

function drawGoalBanner(ctx, sim) {
  const t = TUNE.goalCelebrate - sim.goalTimer;
  const pop = t < 0.25 ? t / 0.25 : 1;
  ctx.save();
  ctx.translate(VIEW.width / 2, 240);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(24,10,32,0.72)';
  roundRect(ctx, -230, -52, 460, 104, 16);
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(sim.lastScorer ? `${sim.lastScorer} finds the net` : 'Into the net!', 0, 32);
  ctx.restore();
}

function drawTrophy(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffd97a';
  // Cup body.
  ctx.beginPath();
  ctx.moveTo(-26, -30);
  ctx.lineTo(26, -30);
  ctx.quadraticCurveTo(22, 6, 0, 10);
  ctx.quadraticCurveTo(-22, 6, -26, -30);
  ctx.fill();
  // Handles.
  ctx.strokeStyle = '#ffd97a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-30, -14, 12, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(30, -14, 12, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  // Stem + base.
  ctx.fillRect(-4, 10, 8, 14);
  ctx.fillRect(-18, 24, 36, 7);
  ctx.restore();
}

function drawTitle(ctx, sim) {
  ctx.fillStyle = 'rgba(20,8,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROOFTOP CUP', VIEW.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Sunset Street Soccer — The Cup Final', VIEW.width / 2, 248);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('3 v 3 on the roof · walls keep the ball live · tricks beat the press', VIEW.width / 2, 284);
  // Lineups.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#f5a623';
  ctx.fillText('GOLD ROOF', VIEW.width / 2 - 190, 350);
  ctx.fillStyle = '#60a5fa';
  ctx.fillText('BLUE SKY', VIEW.width / 2 + 190, 350);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('#1 GK · Reflex 5', VIEW.width / 2 - 190, 380);
  ctx.fillText('#4 DF · Pace 4 · Shot 3 · Pass 4', VIEW.width / 2 - 190, 404);
  ctx.fillText('#10 FW · Pace 4 · Shot 5 · Pass 5', VIEW.width / 2 - 190, 428);
  ctx.fillText('#1 GK · Reflex 5', VIEW.width / 2 + 190, 380);
  ctx.fillText('#4 DF · Pace 4 · Shot 3 · Pass 4', VIEW.width / 2 + 190, 404);
  ctx.fillText('#10 FW · Pace 4 · Shot 5 · Pass 5', VIEW.width / 2 + 190, 428);
  // Controls.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD move · Shift sprint · X pass · hold C to charge a shot · V slide tackle · Z nutmeg / rainbow flick · click to pass', VIEW.width / 2, 490);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  const blink = Math.sin(sim.time * 4) > -0.2;
  if (blink) ctx.fillText('Press Enter to kick off', VIEW.width / 2, 540);
}

function drawFulltime(ctx, sim) {
  ctx.fillStyle = 'rgba(20,8,28,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const won = sim.winner === 'gold';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FULL TIME', VIEW.width / 2, 170);
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(`GLD  ${sim.score.gold} — ${sim.score.blue}  BLU`, VIEW.width / 2, 240);
  if (won) {
    drawTrophy(ctx, VIEW.width / 2, 330, 1.5);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('GOLD ROOF WIN THE CUP!', VIEW.width / 2, 420);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('The rooftop belongs to Gold tonight.', VIEW.width / 2, 456);
  } else if (sim.winner === 'blue') {
    ctx.fillStyle = '#60a5fa';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('BLUE SKY TAKE THE CUP', VIEW.width / 2, 420);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Gold fall at the final whistle.', VIEW.width / 2, 456);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('A draw under the sunset.', VIEW.width / 2, 420);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '18px system-ui, sans-serif';
  const blink = Math.sin(sim.time * 4) > -0.2;
  if (blink) ctx.fillText('Press Enter to play again', VIEW.width / 2, 520);
}

export function render(ctx, sim, dt) {
  // Confetti spawns on goals and on a trophy win (denser than before).
  if (sim.goalTimer > 0 && confetti.length < 120) {
    spawnConfetti(VIEW.width / 2, 200, 8, CONFETTI_COLORS);
  }
  if (sim.screen === 'fulltime' && sim.winner === 'gold' && confetti.length < 160) {
    spawnConfetti(VIEW.width / 2, 220, 6, CONFETTI_COLORS);
  }
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, sim.time);
  drawSkyline(ctx);
  drawRoof(ctx, sim);
  drawCourt(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, sim);
  // Players, sorted by y so nearer ones draw on top.
  const sorted = [...sim.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, sim);
  drawBall(ctx, sim.ball);
  drawConfetti(ctx, dt);
  drawHUD(ctx, sim);
  if (sim.goalTimer > 0) drawGoalBanner(ctx, sim);
  if (sim.screen === 'title') drawTitle(ctx, sim);
  if (sim.screen === 'fulltime') drawFulltime(ctx, sim);
}
