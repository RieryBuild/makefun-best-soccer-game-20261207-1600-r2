// Take the 4 screenshots of ROOFTOP CUP (shots.json) in headless Chrome.
// Usage: node shot.cjs [port] — serves game/, stages each scene through
// window.__roof, and writes screenshots/<file> as JPEG (quality 82).
// Exits 1 if any shot is missing or over 256 KiB.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('/home/hatch/workspace/garapan-wc-browser/node_modules/puppeteer');

const BUILD = __dirname;
const PORT = Number(process.argv[2] || 8909);
const SHOTS = JSON.parse(fs.readFileSync(path.join(BUILD, 'shots.json'), 'utf8')).shots;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const SETUPS = {
  cover: async (page) => {
    await page.evaluate(() => {
      window.__roof.kickoff('gold');
      window.__roof.setClock(76);
      window.__roof.setScore(1, 0);
      window.__roof.stagePossession('gold', 10, 900, 300);
    });
    await page.keyboard.down('KeyD');
    await sleep(900);
    await page.keyboard.up('KeyD');
  },
  goal: async (page) => {
    await page.evaluate(() => {
      window.__roof.kickoff('gold');
      window.__roof.setClock(64);
      window.__roof.setScore(1, 0);
      window.__roof.stagePossession('gold', 10, 980, 340);
      window.__roof.forceGoal('gold');
    });
    await sleep(900);
  },
  title: async (page) => {
    await sleep(700);
  },
  trophy: async (page) => {
    await page.evaluate(() => {
      window.__roof.forceFulltime('gold', 2, 1);
    });
    await sleep(900);
  },
};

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
      const outDir = path.join(BUILD, 'screenshots');
      fs.mkdirSync(outDir, { recursive: true });
      let failures = 0;
      for (const shot of SHOTS) {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`http://127.0.0.1:${PORT}/index.html?debug=1`, { waitUntil: 'networkidle0', timeout: 30000 });
        await sleep(500);
        await SETUPS[shot.name](page);
        await sleep(300);
        const file = path.join(outDir, shot.file);
        await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
        const size = fs.statSync(file).size;
        const ok = size <= 262144 && errors.length === 0;
        console.log(`${ok ? 'PASS' : 'FAIL'} shot ${shot.name}: ${shot.file} ${size} bytes${errors.length ? ` errors: ${errors.join(' | ')}` : ''}`);
        if (!ok) failures += 1;
        await page.close();
      }
      console.log(failures === 0 ? 'SHOTS: ALL PASS' : `SHOTS: ${failures} FAILURES`);
      process.exitCode = failures === 0 ? 0 : 1;
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
