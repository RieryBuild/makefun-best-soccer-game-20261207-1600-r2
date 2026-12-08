// Rooftop Cup — boot, the fixed-step loop, and the debug handle.
// One job: start the game, run it at 60 Hz, and expose the state for tests.
import { VIEW, STEP, MATCH_SECONDS } from './config.js';
import { makeSim, stepSim, kickoff, setClock, setScore } from './sim.js';
import { makeInput, attachInput, consumeIntents } from './input.js';
import { render } from './render.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const debug = params.get('debug') === '1';
const seed = Number(params.get('seed') || 20261208);

const sim = makeSim(seed);
const input = makeInput();
attachInput(input, canvas);
const audio = makeAudio();

let lastGoalCount = 0;
let lastEventCount = 0;
let acc = 0;
let last = performance.now();
// One-shot intents accumulate here until a fixed step consumes them, so a
// key pressed on a frame with no step is not lost.
const pending = { pass: false, tackle: false, trick: false, shootReleased: false, enter: false, mousePass: null };

function playSounds() {
  // New events since the last frame get their sound.
  for (let i = lastEventCount; i < sim.events.length; i += 1) {
    const e = sim.events[i];
    if (e.type === 'goal') audio.goalCheer();
    else if (e.type === 'save') audio.save();
    else if (e.type === 'trick') audio.trick();
  }
  lastEventCount = sim.events.length;
  const goals = sim.score.gold + sim.score.blue;
  if (goals !== lastGoalCount) lastGoalCount = goals;
}

function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  acc += dtMs / 1000;
  const fresh = consumeIntents(input);
  pending.pass = pending.pass || fresh.pass;
  pending.tackle = pending.tackle || fresh.tackle;
  pending.trick = pending.trick || fresh.trick;
  pending.shootReleased = pending.shootReleased || fresh.shootReleased;
  pending.enter = pending.enter || fresh.enter;
  if (fresh.mousePass) pending.mousePass = fresh.mousePass;
  if (fresh.mute) {
    sim.muted = !sim.muted;
    audio.setMuted(sim.muted);
  }
  if (pending.enter) audio.ensure();
  let guard = 0;
  while (acc >= STEP && guard < 5) {
    // The sim reads the pending intents for the first step of the batch.
    stepSim(sim, { ...input, ...pending, shootHeld: input.shootHeld }, STEP);
    // One-shot intents fire once: clear them after the first step.
    pending.pass = false;
    pending.tackle = false;
    pending.trick = false;
    pending.shootReleased = false;
    pending.enter = false;
    pending.mousePass = null;
    acc -= STEP;
    guard += 1;
  }
  if (guard >= 5) acc = 0;
  playSounds();
  render(ctx, sim, dtMs / 1000);
  requestAnimationFrame(frame);
}

// Debug + staging handle: the play-test and the screenshot scenes drive the
// game through this, never by poking internals.
window.__roof = {
  state() {
    const ctrl = sim.controlled;
    return {
      screen: sim.screen,
      players: sim.players.length,
      clock: Math.ceil(sim.clock),
      overtime: sim.overtime,
      score: { ...sim.score },
      winner: sim.winner,
      goalTimer: sim.goalTimer,
      charge: sim.charge,
      ball: {
        x: Math.round(sim.ball.x),
        y: Math.round(sim.ball.y),
        z: Math.round(sim.ball.z),
        owner: sim.ball.owner ? sim.ball.owner.id : null,
        speed: Math.round(Math.hypot(sim.ball.vx, sim.ball.vy)),
      },
      controlled: ctrl ? {
        id: ctrl.id,
        x: Math.round(ctrl.x),
        y: Math.round(ctrl.y),
        stamina: Math.round(ctrl.stamina),
        trickCd: Number(ctrl.trickCd.toFixed(2)),
      } : null,
      events: sim.events.map((e) => e.type),
      trickCds: Object.fromEntries(sim.players.map((p) => [p.id, Number(p.trickCd.toFixed(2))])),
    };
  },
  kickoff(team) {
    kickoff(sim, team);
    sim.screen = 'play';
  },
  setClock(s) { setClock(sim, s); },
  setScore(g, b) { setScore(sim, g, b); },
  // Force a goal celebration for the given team (screenshot staging).
  forceGoal(team) {
    sim.score[team] += 1;
    sim.lastScorer = `${team} #10`;
    sim.goalTimer = 3.2;
    sim.events.push({ type: 'goal', text: `GOAL — ${sim.lastScorer}`, t: sim.time });
  },
  // Jump straight to the trophy screen (screenshot staging).
  forceFulltime(winner, g, b) {
    sim.score.gold = g;
    sim.score.blue = b;
    sim.winner = winner;
    sim.screen = 'fulltime';
    sim.clock = 0;
  },
  // Place the ball with a named player for a staged action shot.
  stagePossession(team, num, x, y) {
    const p = sim.players.find((q) => q.team === team && q.num === num);
    if (!p) return;
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    sim.ball.owner = p;
    sim.ball.x = x + p.face * 16;
    sim.ball.y = y + 10;
    sim.ball.z = 0;
    if (team === 'gold') sim.controlled = p;
  },
  screen() { return sim.screen; },
};

requestAnimationFrame(frame);
