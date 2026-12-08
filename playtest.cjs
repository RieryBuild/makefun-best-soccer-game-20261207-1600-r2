// Play-test ROOFTOP CUP with real keyboard + mouse input in headless Chrome.
// Usage: node playtest.cjs [port] — drives the live game (?debug=1):
// title -> kickoff -> move -> sprint (stamina drains) -> pass -> shoot ->
// trick -> tackle -> mouse pass -> clock ticks -> full-time (debug clock) ->
// restart. Exits 1 on any failure.
const { spawn } = require('node:child_process');
const puppeteer = require('/home/hatch/workspace/garapan-wc-browser/node_modules/puppeteer');

const BUILD = __dirname;
const PORT = Number(process.argv[2] || 8908);
let failures = 0;

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitFor(state, pred, timeoutMs = 12000, label = '') {
  const t0 = Date.now();
  let s = await state();
  while (!pred(s) && Date.now() - t0 < timeoutMs) {
    await sleep(250);
    s = await state();
  }
  if (!pred(s)) console.log(`  (waitFor timeout: ${label})`);
  return s;
}

async function main() {
  const server = spawn(process.execPath, ['serve.ts', '--port', String(PORT)], {
    cwd: BUILD,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });
  try {
    for (let i = 0; i < 50 && !serverLog.includes('game/ is on'); i += 1) await sleep(100);
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,720', '--force-device-scale-factor=1'],
      defaultViewport: { width: 1280, height: 720 },
    });
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error' && !(m.location() && m.location().url && m.location().url.includes('favicon'))) errors.push(`console: ${m.text()}`); });
      page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`reqfail: ${r.url()}`); });
      const state = () => page.evaluate(() => window.__roof.state());
      await page.goto(`http://127.0.0.1:${PORT}/index.html?debug=1`, { waitUntil: 'networkidle0', timeout: 30000 });
      await sleep(600);
      let s = await state();
      check('title screen loads', s.screen === 'title', `screen=${s.screen}`);
      check('6 players on the court', s.players === 6, `players=${s.players}`);

      // Kick off with Enter.
      await page.keyboard.press('Enter');
      await sleep(400);
      s = await state();
      check('Enter kicks off (screen=play)', s.screen === 'play', `screen=${s.screen}`);
      check('Gold #10 starts with the ball', s.ball.owner === 'gold#10', `owner=${s.ball.owner}`);
      const clock0 = s.clock;
      check('clock starts at 2:00', clock0 === 120, `clock=${clock0}`);

      // Move right with D: the controlled player must travel.
      const x0 = s.controlled.x;
      await page.keyboard.down('KeyD');
      await sleep(1200);
      await page.keyboard.up('KeyD');
      s = await state();
      check('D moves the controlled player right', s.controlled.x > x0 + 40, `x ${x0} -> ${s.controlled.x}`);

      // Sprint with Shift: stamina must drain below 100.
      await page.keyboard.down('ShiftLeft');
      await page.keyboard.down('KeyD');
      await sleep(2000);
      await page.keyboard.up('KeyD');
      await page.keyboard.up('ShiftLeft');
      s = await state();
      check('sprint drains stamina', s.controlled.stamina < 95, `stamina=${s.controlled.stamina}`);

      // Pass with X from a clean kickoff: the ball must leave #10.
      await page.evaluate(() => window.__roof.kickoff('gold'));
      await sleep(600);
      s = await state();
      check('clean kickoff before the pass', s.ball.owner === 'gold#10', `owner=${s.ball.owner}`);
      await page.keyboard.press('KeyX');
      s = await waitFor(state, (x) => x.ball.owner !== 'gold#10' || x.ball.speed > 60, 6000, 'pass leaves #10');
      check('X passes the ball off #10', s.ball.owner !== 'gold#10' || s.ball.speed > 60, `owner=${s.ball.owner} speed=${s.ball.speed}`);

      // Chase the ball back: steer at the carrier and tackle when close.
      let regained = false;
      {
        const t0 = Date.now();
        while (Date.now() - t0 < 15000) {
          s = await state();
          if (s.ball.owner !== null && s.ball.owner.startsWith('gold')) { regained = true; break; }
          const dx = s.ball.x - s.controlled.x;
          const dy = s.ball.y - s.controlled.y;
          const keyX = dx > 12 ? 'KeyD' : dx < -12 ? 'KeyA' : null;
          const keyY = dy > 12 ? 'KeyS' : dy < -12 ? 'KeyW' : null;
          const keys = [keyX, keyY].filter(Boolean);
          for (const k of keys) await page.keyboard.down(k);
          if (Math.hypot(dx, dy) < 40) await page.keyboard.press('KeyV');
          await sleep(300);
          for (const k of keys) await page.keyboard.up(k);
        }
      }
      s = await state();
      check('Gold regains possession (active defending + tackle)', regained && s.ball.owner !== null && s.ball.owner.startsWith('gold'), `owner=${s.ball.owner}`);

      // Trick with Z: a trick event must fire and the trickster's cooldown must start.
      await page.keyboard.press('KeyZ');
      await sleep(400);
      s = await state();
      const anyCd = Object.values(s.trickCds || {}).some((v) => v > 0);
      check('Z fires a trick (event + cooldown)', s.events.includes('trick') && anyCd, `events=${s.events.join(',')} trickCds=${JSON.stringify(s.trickCds)}`);

      // Shot from a clean kickoff: drive at the goal and shoot on the run.
      await page.evaluate(() => window.__roof.kickoff('gold'));
      await sleep(1200);
      s = await state();
      check('clean kickoff before the shot', s.ball.owner === 'gold#10', `owner=${s.ball.owner}`);
      await page.keyboard.down('ShiftLeft');
      await page.keyboard.down('KeyD');
      await sleep(500);
      await page.keyboard.down('KeyC');
      await sleep(600);
      await page.keyboard.up('KeyC');
      await page.keyboard.up('KeyD');
      await page.keyboard.up('ShiftLeft');
      s = await waitFor(state, (x) => x.ball.owner === null && x.ball.speed > 200, 4000, 'shot fires');
      check('charged shot fires (ball loose + fast)', s.ball.owner === null && s.ball.speed > 200, `owner=${s.ball.owner} speed=${s.ball.speed}`);

      // Clock must tick down during play.
      const c1 = s.clock;
      await sleep(3000);
      s = await state();
      check('match clock ticks down', s.clock < c1, `clock ${c1} -> ${s.clock}`);

      // Mouse pass: click a teammate's position to pass to them.
      await page.evaluate(() => window.__roof.kickoff('gold'));
      await sleep(1200);
      s = await state();
      check('debug kickoff resets to Gold #10', s.ball.owner === 'gold#10', `owner=${s.ball.owner}`);
      await page.mouse.click(1000, 360);
      s = await waitFor(state, (x) => x.ball.owner !== 'gold#10' || x.ball.speed > 60, 6000, 'mouse pass');
      check('mouse click passes the ball', s.ball.owner !== 'gold#10' || s.ball.speed > 60, `owner=${s.ball.owner} speed=${s.ball.speed}`);

      // Full-time: a non-tied score + the clock low ends the match.
      await page.evaluate(() => { window.__roof.setScore(1, 0); window.__roof.setClock(2); });
      s = await waitFor(state, (x) => x.screen === 'fulltime', 10000, 'full-time');
      check('clock hitting 0 ends the match (full-time screen)', s.screen === 'fulltime', `screen=${s.screen}`);
      check('full-time shows a score', typeof s.score.gold === 'number' && typeof s.score.blue === 'number', `score=${s.score.gold}-${s.score.blue}`);
      check('full-time winner is Gold (1-0)', s.winner === 'gold', `winner=${s.winner}`);

      // Restart from full-time.
      await page.keyboard.press('Enter');
      await sleep(400);
      s = await state();
      check('Enter returns to the title screen', s.screen === 'title', `screen=${s.screen}`);

      // Golden goal: a tied game at 0:00 goes to overtime, not full-time.
      await page.keyboard.press('Enter');
      await sleep(400);
      await page.evaluate(() => { window.__roof.setScore(0, 0); window.__roof.setClock(1); });
      s = await waitFor(state, (x) => x.overtime === true, 8000, 'overtime');
      check('tied game at 0:00 goes to golden-goal overtime', s.overtime === true && s.screen === 'play', `overtime=${s.overtime} screen=${s.screen}`);

      check('0 page errors, 0 failed requests', errors.length === 0, errors.join(' | ').slice(0, 300));
      console.log(failures === 0 ? 'PLAY-TEST: ALL PASS' : `PLAY-TEST: ${failures} FAILURES`);
      process.exitCode = failures === 0 ? 0 : 1;
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
