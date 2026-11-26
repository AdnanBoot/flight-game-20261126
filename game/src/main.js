// Main game loop, screen state machine (title, flying, paused, landed, crashed),
// fixed-timestep simulation, and wiring of input, physics, rendering, HUD, and audio.

import { PALETTE, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createWorld, PHASE_CRASHED, PHASE_LANDED } from './world.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { createCamera, renderWorld, updateCamera } from './render.js';
import { drawAircraft } from './aircraft-view.js';
import { drawInstruments } from './instruments.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed')) || 1;
const shotName = params.get('shot');

const input = createInput(canvas);
const world = createWorld(seedParam);
const particles = createParticles();
const audio = createAudio();
const cam = createCamera();

let screen = 'title';
let paused = false;
let time = 0;
let accumulator = 0;
let lastTimestamp = performance.now();

function resizeCanvas() {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
}
resizeCanvas();

function announce(text) {
  if (statusEl.textContent !== text) statusEl.textContent = text;
}

function startFlight() {
  audio.ensureStarted();
  world.reset(seedParam);
  particles.clear();
  Object.assign(cam, createCamera());
  screen = 'flying';
  paused = false;
  announce('Flight started. Fly through the valley rings, then land on the runway.');
}

function drawOverlayCard(title, subtitle, lines, accent = PALETTE.hudCyan) {
  const w = VIEW.width;
  const h = VIEW.height;
  const boxW = 540;
  const boxH = 290;
  const x0 = w * 0.5 - boxW * 0.5;
  const y0 = h * 0.5 - boxH * 0.5 - 12;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 26, 0.86)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x0, y0, boxW, boxH, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w * 0.5, y0 + 50);

  ctx.fillStyle = '#d4e4f7';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(subtitle, w * 0.5, y0 + 78);

  ctx.textAlign = 'left';
  ctx.font = '14px monospace';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillStyle = i === lines.length - 1 ? PALETTE.hudAmber : PALETTE.hudText;
    ctx.fillText(lines[i], x0 + 44, y0 + 118 + i * 28);
  }
  ctx.restore();
}

function renderFrame() {
  const w = VIEW.width;
  const h = VIEW.height;
  const { plane, terrain, scoreBreakdown, ringsCleared, rings } = world.state;

  ctx.save();
  if (plane.shake > 0) {
    const mag = plane.shake * 9;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  renderWorld(ctx, world.state, particles, cam, time, w, h);
  drawAircraft(ctx, plane, terrain, w, h);
  ctx.restore();

  if (screen !== 'title') {
    drawInstruments(ctx, world, w, h);
  }

  if (screen === 'title') {
    drawOverlayCard(
      'RIDGELINE',
      'Valley Prop Sortie — Rings & Runway Landing',
      [
        'THROTTLE      W / S  or  + / -',
        'PITCH & BANK  Arrow Keys / A D  (or Drag Mouse)',
        'LANDING GEAR  G  (Required for Runway Touchdown)',
        'SHORTCUTS     P Pause  |  M Mute  |  R Restart',
        'PRESS SPACE OR CLICK TO TAKE OFF',
      ],
      PALETTE.hudCyan,
    );
  } else if (paused) {
    drawOverlayCard(
      'PAUSED',
      'Flight Simulation Paused',
      ['Press P to Resume', 'Press R to Restart Sortie'],
      PALETTE.hudAmber,
    );
  } else if (screen === 'landed') {
    drawOverlayCard(
      `LANDED — GRADE ${scoreBreakdown.grade}`,
      'Runway 36 Touchdown Complete',
      [
        `RINGS CLEARED   ${ringsCleared} / ${rings.length}     +${scoreBreakdown.rings}`,
        `LANDING QUALITY          +${scoreBreakdown.landing}`,
        `REMAINING FUEL  ${Math.round(plane.fuel)}%      +${scoreBreakdown.fuel}`,
        `HULL INTEGRITY  ${Math.round(plane.hull)}%      +${scoreBreakdown.hull}`,
        `TOTAL SCORE     ${scoreBreakdown.total}   (Press R or Space to Fly Again)`,
      ],
      PALETTE.hudGreen,
    );
  } else if (screen === 'crashed') {
    drawOverlayCard(
      'CRASHED',
      plane.crashReason || 'Aircraft Lost',
      [
        `RINGS CLEARED   ${ringsCleared} / ${rings.length}`,
        `RING SCORE      ${scoreBreakdown.rings}`,
        `ALTITUDE AGL    ${Math.max(0, Math.round(plane.y - terrain.heightAt(plane.x, plane.z)))} ft`,
        'Press R or Space to Retry Sortie',
      ],
      PALETTE.hudRed,
    );
  }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;

  if (input.consumeAction('mute')) audio.toggleMute();
  if (input.consumeAction('restart')) startFlight();

  if (screen === 'title' || screen === 'landed' || screen === 'crashed') {
    if (input.consumeAction('start')) startFlight();
  } else if (input.consumeAction('pause')) {
    paused = !paused;
  }

  if (screen === 'flying' && !paused) {
    if (input.consumeAction('gear')) {
      world.state.plane.gearDown = !world.state.plane.gearDown;
      audio.playGear();
    }

    accumulator += dt;
    while (accumulator >= STEP) {
      const sampled = input.sample();
      const ev = world.step(STEP, sampled, false);

      if (ev.ringCleared && ev.ringPos) {
        particles.spawnBurst(ev.ringPos.x, ev.ringPos.y, ev.ringPos.z, ev.ringCenter ? '#6be6ff' : '#ffb84d', 24);
        audio.playRing(ev.ringCenter);
      }
      if (ev.ringPostHit || ev.scraped) {
        audio.playTouchdown();
      }
      if (ev.crashed) {
        audio.playCrash();
        screen = 'crashed';
        announce(`Crashed: ${world.state.plane.crashReason}`);
      } else if (ev.landed || world.state.phase === PHASE_LANDED) {
        audio.playTouchdown();
        screen = 'landed';
        announce(`Landed! Total score ${world.state.scoreBreakdown.total}`);
      } else if (world.state.phase === PHASE_CRASHED) {
        screen = 'crashed';
      }

      const p = world.state.plane;
      if (p.onGround && p.speed > 15) {
        particles.spawnTrail(p.x, p.y - 1.5, p.z, 'rgba(210, 198, 175, 0.65)', 5);
      } else if (p.hull < 60 && Math.random() < 0.35) {
        particles.spawnTrail(p.x, p.y, p.z, 'rgba(90, 95, 105, 0.7)', 6);
      }

      particles.step(STEP);
      updateCamera(cam, p, STEP);
      time += STEP;
      accumulator -= STEP;
    }
    audio.update(world.state.plane, true, dt);
  } else if (screen === 'title') {
    accumulator += dt;
    while (accumulator >= STEP) {
      world.step(STEP, { pitch: 0, roll: 0, throttleDelta: 0 }, true);
      updateCamera(cam, world.state.plane, STEP);
      time += STEP;
      accumulator -= STEP;
    }
    audio.update(world.state.plane, false, dt);
  } else {
    audio.update(world.state.plane, false, dt);
  }

  renderFrame();
  requestAnimationFrame(tick);
}

if (shotName) {
  const staged = stageShot(shotName, world, particles, cam);
  screen = staged.screen;
  time = 1.2;
  renderFrame();
} else {
  updateCamera(cam, world.state.plane, 1);
  requestAnimationFrame(tick);
}
