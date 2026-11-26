// Mission state, target ring sequence, runway approach tracking, and score breakdown.

import { MISSION, TERRAIN } from './config.js';
import { createAircraft, stepAircraft } from './flight-model.js';
import { createTerrain } from './terrain.js';
import { createRandom } from './random.js';

export const PHASE_RINGS = 'rings';
export const PHASE_APPROACH = 'approach';
export const PHASE_LANDED = 'landed';
export const PHASE_CRASHED = 'crashed';

export function createWorld(seed = 1) {
  let currentSeed = seed;
  let terrain = createTerrain(currentSeed);
  let plane = createAircraft();
  let rings = [];
  let nextRingIndex = 0;
  let phase = PHASE_RINGS;
  let elapsed = 0;
  let ringsCleared = 0;
  let scoreBreakdown = {
    rings: 0,
    landing: 0,
    fuel: 0,
    hull: 0,
    total: 0,
    grade: 'A',
  };
  let bannerText = 'CLIMB THROUGH VALLEY RINGS';

  function buildRings(s) {
    const rand = createRandom(s * 3571 + 99);
    const list = [];
    const startZ = 820;
    const endZ = TERRAIN.runwayZStart - 950;
    const stepZ = (endZ - startZ) / (MISSION.ringCount - 1);

    for (let i = 0; i < MISSION.ringCount; i += 1) {
      const z = startZ + i * stepZ;
      const t = i / (MISSION.ringCount - 1);
      // Scenic S-curve over the valley, then align toward runway centerline
      const sway = Math.sin(t * Math.PI * 2.1) * 190 * (1 - t * 0.65);
      const x = sway + (rand() - 0.5) * 36 * (1 - t);
      const ground = terrain.heightAt(x, z);
      const altitudeCurve = i < 4 ? 110 + i * 22 : 175 - (i - 4) * 26;
      const y = Math.max(ground + 52, altitudeCurve);
      list.push({
        id: i + 1,
        x,
        y,
        z,
        radius: MISSION.ringRadius,
        cleared: false,
        missed: false,
      });
    }
    return list;
  }

  function reset(newSeed = currentSeed) {
    currentSeed = newSeed;
    terrain = createTerrain(currentSeed);
    plane = createAircraft();
    rings = buildRings(currentSeed);
    nextRingIndex = 0;
    phase = PHASE_RINGS;
    elapsed = 0;
    ringsCleared = 0;
    scoreBreakdown = { rings: 0, landing: 0, fuel: 0, hull: 0, total: 0, grade: 'A' };
    bannerText = 'FLY THROUGH RING 1 / 8';
  }

  function computeLandingScore() {
    const centerOffset = Math.abs(plane.x - TERRAIN.runwayX);
    const alignFactor = Math.max(0.2, 1 - centerOffset / (TERRAIN.runwayWidth * 0.6));
    const hullFactor = plane.hull / 100;
    const landing = Math.round(MISSION.landingBaseScore * alignFactor * (0.5 + 0.5 * hullFactor));
    const fuel = Math.round(plane.fuel * MISSION.fuelBonusMultiplier);
    const hull = Math.round(plane.hull * MISSION.hullBonusMultiplier);
    const total = scoreBreakdown.rings + landing + fuel + hull;
    const grade = total >= 3100 ? 'S' : total >= 2500 ? 'A' : total >= 1800 ? 'B' : 'C';
    scoreBreakdown.landing = landing;
    scoreBreakdown.fuel = fuel;
    scoreBreakdown.hull = hull;
    scoreBreakdown.total = total;
    scoreBreakdown.grade = grade;
  }

  function step(dt, input, isDemo = false) {
    const prevZ = plane.z;
    const events = {
      ringCleared: false,
      ringCenter: false,
      ringPostHit: false,
      crashed: false,
      landed: false,
      scraped: false,
      ringPos: null,
    };

    if (isDemo) {
      plane.z += 42 * dt;
      plane.propAngle += 32 * dt;
      plane.y = 140 + Math.sin(plane.z * 0.002) * 14;
      plane.roll = Math.sin(plane.z * 0.0015) * 0.14;
      if (plane.z > 4200) plane.z = 200;
      return events;
    }

    if (phase === PHASE_LANDED || phase === PHASE_CRASHED) return events;

    elapsed += dt;
    const flightEvents = stepAircraft(plane, input, terrain, dt);
    events.scraped = flightEvents.scraped;

    if (flightEvents.crashed) {
      phase = PHASE_CRASHED;
      bannerText = `CRASHED: ${plane.crashReason.toUpperCase()}`;
      scoreBreakdown.total = scoreBreakdown.rings;
      events.crashed = true;
      return events;
    }

    if (flightEvents.landed) {
      phase = PHASE_LANDED;
      computeLandingScore();
      bannerText = 'LANDED — SORTIE COMPLETE';
      events.landed = true;
      return events;
    }

    // Check ring gates
    if (phase === PHASE_RINGS && nextRingIndex < rings.length) {
      const ring = rings[nextRingIndex];
      const crossedZ = prevZ <= ring.z && plane.z >= ring.z;
      const distXY = Math.hypot(plane.x - ring.x, plane.y - ring.y);

      if (crossedZ) {
        if (distXY <= ring.radius * 0.65) {
          ring.cleared = true;
          ringsCleared += 1;
          scoreBreakdown.rings += MISSION.ringScoreCenter;
          events.ringCleared = true;
          events.ringCenter = true;
          events.ringPos = { x: ring.x, y: ring.y, z: ring.z };
          nextRingIndex += 1;
        } else if (distXY <= MISSION.ringOuterRadius) {
          ring.cleared = true;
          ringsCleared += 1;
          scoreBreakdown.rings += MISSION.ringScoreGraze;
          events.ringCleared = true;
          events.ringPos = { x: ring.x, y: ring.y, z: ring.z };
          nextRingIndex += 1;
        } else if (distXY <= MISSION.ringOuterRadius + 10 && plane.y < ring.y + 12) {
          // Grazed support pylon
          plane.hull = Math.max(0, plane.hull - 18);
          plane.shake = 0.7;
          events.ringPostHit = true;
          ring.missed = true;
          nextRingIndex += 1;
          if (plane.hull <= 0) {
            plane.crashReason = 'Ring pylon collision';
            phase = PHASE_CRASHED;
            events.crashed = true;
          }
        } else if (plane.z > ring.z + 35) {
          ring.missed = true;
          nextRingIndex += 1;
        }
      }

      if (nextRingIndex >= rings.length) {
        phase = PHASE_APPROACH;
        bannerText = 'FINAL APPROACH — LOWER GEAR [G] & LAND ON RUNWAY';
      } else {
        bannerText = `FLY THROUGH RING ${nextRingIndex + 1} / ${rings.length}`;
      }
    }

    // Approach guidance & go-around check
    if (phase === PHASE_APPROACH && plane.z > TERRAIN.runwayZStart + TERRAIN.runwayLength + 180 && !plane.onGround) {
      bannerText = 'OVERSHOT RUNWAY — TURN AROUND OR RESTART [R]';
    }

    scoreBreakdown.total = scoreBreakdown.rings;
    return events;
  }

  function getActiveTarget() {
    if (phase === PHASE_RINGS && nextRingIndex < rings.length) {
      const r = rings[nextRingIndex];
      return { kind: 'ring', x: r.x, y: r.y, z: r.z, label: `RING ${nextRingIndex + 1}` };
    }
    return {
      kind: 'runway',
      x: TERRAIN.runwayX,
      y: TERRAIN.runwayElevation + 4,
      z: TERRAIN.runwayZStart + 160,
      label: 'RUNWAY 36',
    };
  }

  reset(seed);

  return {
    get state() {
      return {
        seed: currentSeed,
        terrain,
        plane,
        rings,
        nextRingIndex,
        ringsCleared,
        phase,
        elapsed,
        scoreBreakdown,
        bannerText,
      };
    },
    reset,
    step,
    getActiveTarget,
  };
}
