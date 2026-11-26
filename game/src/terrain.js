// Seeded valley terrain generator: rolling ridges, winding river, flat runway
// basin, and deterministic props (trees, farmhouses) for visual landmarks.

import { TERRAIN } from './config.js';
import { createRandom } from './random.js';

export function createTerrain(seed = 1) {
  const rand = createRandom(seed * 7919 + 17);
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  const phaseC = rand() * Math.PI * 2;

  function riverCenterX(z) {
    return -180 + Math.sin(z * 0.0014 + phaseA) * 140 + Math.cos(z * 0.0007 + phaseB) * 70;
  }

  function isOnRunway(x, z) {
    const hw = TERRAIN.runwayWidth * 0.5;
    return (
      Math.abs(x - TERRAIN.runwayX) <= hw &&
      z >= TERRAIN.runwayZStart &&
      z <= TERRAIN.runwayZStart + TERRAIN.runwayLength
    );
  }

  function runwayBlend(x, z) {
    const dx = Math.max(0, Math.abs(x - TERRAIN.runwayX) - TERRAIN.runwayWidth * 1.4);
    const zMid = TERRAIN.runwayZStart + TERRAIN.runwayLength * 0.5;
    const dz = Math.max(0, Math.abs(z - zMid) - TERRAIN.runwayLength * 0.65);
    const dist = Math.hypot(dx, dz);
    return Math.min(1, dist / 240);
  }

  function heightAt(x, z) {
    const riverX = riverCenterX(z);
    const distToRiver = Math.abs(x - riverX);
    const valley = Math.pow(Math.min(1, Math.abs(x) / 920), 1.65) * 210;
    const ridge1 = Math.sin(x * 0.0042 + phaseA) * Math.cos(z * 0.0031 + phaseB) * 44;
    const ridge2 = Math.sin(x * 0.0095 - z * 0.0062 + phaseC) * 18;
    const knolls = Math.cos(z * 0.0018 + phaseB) * 16;

    let h = TERRAIN.runwayElevation + valley + ridge1 + ridge2 + knolls;

    // Carve gentle river channel
    if (distToRiver < TERRAIN.riverWidth * 2.2) {
      const riverFactor = Math.max(0, 1 - distToRiver / (TERRAIN.riverWidth * 2.2));
      h = h * (1 - riverFactor * 0.72) + (TERRAIN.runwayElevation - 7) * (riverFactor * 0.72);
    }

    // Flatten basin around the airstrip
    const blend = runwayBlend(x, z);
    return TERRAIN.runwayElevation * (1 - blend) + h * blend;
  }

  function isRiver(x, z) {
    return Math.abs(x - riverCenterX(z)) < TERRAIN.riverWidth * 0.55 && !isOnRunway(x, z);
  }

  // Generate deterministic scenery props (trees & valley houses) along the corridor
  const props = [];
  for (let z = 200; z <= 7800; z += 75) {
    for (let i = 0; i < 4; i += 1) {
      const side = rand() > 0.5 ? 1 : -1;
      const x = side * (95 + rand() * 820);
      if (isOnRunway(x, z) || isRiver(x, z)) continue;
      if (Math.abs(x - TERRAIN.runwayX) < 115 && z > TERRAIN.runwayZStart - 260 && z < TERRAIN.runwayZStart + TERRAIN.runwayLength + 260) {
        continue;
      }
      const y = heightAt(x, z);
      const isHouse = i === 0 && Math.abs(x) < 360 && rand() < 0.24;
      props.push({
        x,
        y,
        z,
        kind: isHouse ? 'house' : 'tree',
        scale: isHouse ? 0.9 + rand() * 0.35 : 0.75 + rand() * 0.7,
        tint: rand(),
      });
    }
  }

  return {
    heightAt,
    riverCenterX,
    isOnRunway,
    isRiver,
    props,
  };
}
