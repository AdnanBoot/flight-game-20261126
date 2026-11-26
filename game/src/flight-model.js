// Aircraft flight physics: throttle, airspeed/pitch energy exchange, stall,
// banked turns, fuel consumption, gear drag, runway rollout, and collision checks.

import { PHYSICS, TERRAIN } from './config.js';

export function createAircraft() {
  return {
    x: 0,
    y: 125,
    z: 200,
    heading: 0,
    pitch: 0.02,
    roll: 0,
    speed: 102,
    throttle: 0.72,
    vsi: 0,
    fuel: 100,
    hull: 100,
    gearDown: false,
    stalling: false,
    onGround: false,
    propAngle: 0,
    shake: 0,
    crashReason: '',
  };
}

export function stepAircraft(plane, input, terrain, dt) {
  const events = {
    crashed: false,
    landed: false,
    scraped: false,
    gearToggled: false,
  };

  if (plane.shake > 0) plane.shake = Math.max(0, plane.shake - dt * 2.8);

  // Throttle control
  if (input.throttleDelta !== 0) {
    plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt * 0.55));
  }

  // Fuel burn
  const burnRate = PHYSICS.fuelBurnIdle + plane.throttle * PHYSICS.fuelBurnThrottle;
  plane.fuel = Math.max(0, plane.fuel - burnRate * dt);
  const effectiveThrottle = plane.fuel > 0 ? plane.throttle : 0;

  if (plane.onGround) {
    // Runway rollout deceleration
    plane.throttle = Math.max(0, plane.throttle - dt * 0.8);
    plane.pitch = Math.max(0, plane.pitch * (1 - dt * 4));
    plane.roll *= 1 - dt * 6;
    plane.speed = Math.max(0, plane.speed - (PHYSICS.rolloutDecel + (1 - effectiveThrottle) * 12) * dt);
    plane.vsi = 0;
    plane.z += Math.cos(plane.heading) * plane.speed * dt;
    plane.x += Math.sin(plane.heading) * plane.speed * dt;
    plane.y = terrain.heightAt(plane.x, plane.z) + 2.2;
    plane.propAngle += (0.25 + effectiveThrottle * 0.75) * 42 * dt;
    if (plane.speed < 8) events.landed = true;
    return events;
  }

  // Pitch & Roll steering (responsive at every speed, slightly damped near stall)
  const authority = 0.55 + 0.45 * Math.min(1, plane.speed / PHYSICS.cruiseSpeed);
  plane.pitch += input.pitch * PHYSICS.pitchRate * authority * dt;
  plane.pitch = Math.max(-PHYSICS.maxPitch, Math.min(PHYSICS.maxPitch, plane.pitch));

  if (input.roll !== 0) {
    plane.roll += input.roll * PHYSICS.rollRate * authority * dt;
  } else {
    plane.roll -= Math.sign(plane.roll) * Math.min(Math.abs(plane.roll), PHYSICS.rollReturnRate * dt);
  }
  plane.roll = Math.max(-PHYSICS.maxRoll, Math.min(PHYSICS.maxRoll, plane.roll));

  // Banked turns change heading and gently bleed nose/lift
  const turnRate = Math.sin(plane.roll) * PHYSICS.turnRateFactor * (0.7 + 0.3 * (plane.speed / PHYSICS.cruiseSpeed));
  plane.heading += turnRate * dt;

  // Energy exchange: thrust vs drag + climbing costs speed / diving gains speed
  const thrust = effectiveThrottle * PHYSICS.maxThrustAccel;
  const drag = (PHYSICS.dragCoeff + (plane.gearDown ? PHYSICS.gearDrag : 0)) * plane.speed * plane.speed;
  const gravityAccel = -Math.sin(plane.pitch) * PHYSICS.gravitySpeedCoupling;

  plane.speed += (thrust - drag + gravityAccel) * dt;
  plane.speed = Math.max(PHYSICS.minSpeed, Math.min(PHYSICS.maxSpeed, plane.speed));

  // Stall behavior below stallSpeed
  plane.stalling = plane.speed < PHYSICS.stallSpeed;
  if (plane.stalling) {
    plane.pitch = Math.max(-PHYSICS.maxPitch, plane.pitch - 0.55 * dt);
  }

  // Vertical speed & position integration
  const liftBias = (plane.speed - PHYSICS.baseLiftSpeed) * 0.14;
  const bankSink = Math.abs(Math.sin(plane.roll)) * PHYSICS.bankLiftPenalty;
  const climbVy = Math.sin(plane.pitch) * plane.speed * PHYSICS.climbLiftFactor;
  const vy = climbVy + liftBias - bankSink - (plane.stalling ? 14 : 0);

  const prevY = plane.y;
  plane.x += Math.sin(plane.heading) * Math.cos(plane.pitch) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * Math.cos(plane.pitch) * plane.speed * dt;
  plane.y += vy * dt;
  plane.vsi = (plane.y - prevY) / dt;
  plane.propAngle += (0.2 + effectiveThrottle * 0.8) * 48 * dt;

  // Terrain & runway contact check
  const groundY = terrain.heightAt(plane.x, plane.z);
  const agl = plane.y - groundY;

  if (agl <= 2.4) {
    const onStrip = terrain.isOnRunway(plane.x, plane.z);
    const descentRate = -plane.vsi;
    const aligned = Math.abs(Math.sin(plane.heading)) < 0.28 && Math.abs(plane.roll) < 0.25;

    if (onStrip && plane.gearDown && aligned && descentRate <= PHYSICS.safeTouchdownVsi && plane.speed <= PHYSICS.maxTouchdownSpeed) {
      plane.onGround = true;
      plane.y = groundY + 2.2;
      const hardPenalty = Math.max(0, (descentRate - 4.5) * 3.5);
      plane.hull = Math.max(0, plane.hull - hardPenalty);
      if (hardPenalty > 5) plane.shake = 0.35;
      events.scraped = hardPenalty > 5;
    } else {
      plane.y = groundY + 2.2;
      plane.hull = 0;
      plane.shake = 1.0;
      if (!onStrip) {
        plane.crashReason = 'Terrain impact off runway';
      } else if (!plane.gearDown) {
        plane.crashReason = 'Gear-up belly impact on runway';
      } else if (!aligned) {
        plane.crashReason = 'Runway alignment / wingtip strike';
      } else if (plane.speed > PHYSICS.maxTouchdownSpeed) {
        plane.crashReason = `Overspeed touchdown (${Math.round(plane.speed)} kt)`;
      } else {
        plane.crashReason = `Hard landing (${Math.round(descentRate * 60)} fpm)`;
      }
      events.crashed = true;
    }
  }

  return events;
}
