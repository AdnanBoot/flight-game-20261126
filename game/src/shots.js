// Deterministic screenshot scenes behind ?shot=cover|rings|approach|landed.
// Each scene runs the real flight simulation forward from a fresh world using
// an autopilot that steers through the rings and lands on the valley runway.

import { STEP, TERRAIN } from './config.js';
import { PHASE_LANDED, PHASE_RINGS } from './world.js';
import { updateCamera } from './render.js';

function autopilotInput(world) {
  const { plane, phase } = world.state;
  const target = world.getActiveTarget();

  const dx = target.x - plane.x;
  const dz = Math.max(10, target.z - plane.z);
  const desiredHeading = Math.atan2(dx, dz);
  let headingErr = desiredHeading - plane.heading;
  while (headingErr > Math.PI) headingErr -= Math.PI * 2;
  while (headingErr < -Math.PI) headingErr += Math.PI * 2;

  const desiredRoll = Math.max(-0.55, Math.min(0.55, headingErr * 2.2));
  const rollCmd = Math.max(-1, Math.min(1, (desiredRoll - plane.roll) * 2.5));

  // On final approach, aim for gentle descent onto runway threshold
  let aimY = target.y;
  let desiredSpeed = 108;
  if (phase !== PHASE_RINGS) {
    const distToRunway = Math.max(0, TERRAIN.runwayZStart + 160 - plane.z);
    aimY = TERRAIN.runwayElevation + 3.5 + Math.min(95, distToRunway * 0.075);
    desiredSpeed = distToRunway < 550 ? 74 : 88;
    if (!plane.gearDown && distToRunway < 950) {
      plane.gearDown = true;
    }
  }

  const dy = aimY - plane.y;
  const dist = Math.hypot(dx, dz);
  const desiredPitch = Math.max(-0.32, Math.min(0.32, Math.atan2(dy, Math.max(60, dist)) * 1.6));
  const pitchCmd = Math.max(-1, Math.min(1, (desiredPitch - plane.pitch) * 3.0));

  let throttleDelta = 0;
  if (plane.speed < desiredSpeed - 4) throttleDelta = 1;
  else if (plane.speed > desiredSpeed + 4) throttleDelta = -1;

  return { pitch: pitchCmd, roll: rollCmd, throttleDelta };
}

export function stageShot(name, world, particles, cam) {
  world.reset();
  particles.clear();

  const targetSeconds =
    name === 'cover' ? 9.2 :
    name === 'rings' ? 24.5 :
    name === 'approach' ? 53.0 :
    name === 'landed' ? 95.0 : 0;

  if (targetSeconds === 0) {
    for (let i = 0; i < 120; i += 1) {
      world.step(STEP, { pitch: 0, roll: 0, throttleDelta: 0 }, true);
      updateCamera(cam, world.state.plane, STEP);
    }
    return { screen: 'title' };
  }

  const maxSteps = Math.round(targetSeconds / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    const input = autopilotInput(world);
    const ev = world.step(STEP, input, false);
    if (ev.ringCleared && ev.ringPos) {
      particles.spawnBurst(ev.ringPos.x, ev.ringPos.y, ev.ringPos.z, '#6be6ff', 24);
    }
    particles.step(STEP);
    updateCamera(cam, world.state.plane, STEP);
    if (name === 'landed' && world.state.phase === PHASE_LANDED) break;
  }

  return {
    screen: world.state.phase === PHASE_LANDED ? 'landed' : 'flying',
  };
}
