// Pseudo-3D chase-view renderer: rotated sky gradient, sun, clouds, valley terrain
// grid with river and ridges, runway, trees/houses, glowing target rings, and particles.

import { PALETTE, TERRAIN, VIEW } from './config.js';

export function createCamera() {
  return {
    x: 0,
    y: 135,
    z: 160,
    heading: 0,
    pitch: 0,
    roll: 0,
    fov: VIEW.fov,
  };
}

export function updateCamera(cam, plane, dt) {
  const chaseDist = 44 + (plane.speed - 90) * 0.08;
  const chaseHeight = 11.5;
  const targetX = plane.x - Math.sin(plane.heading) * chaseDist;
  const targetZ = plane.z - Math.cos(plane.heading) * chaseDist;
  const targetY = plane.y + chaseHeight - Math.sin(plane.pitch) * 10;

  const lerp = Math.min(1, dt * 10);
  cam.x += (targetX - cam.x) * lerp;
  cam.y += (targetY - cam.y) * lerp;
  cam.z += (targetZ - cam.z) * lerp;
  cam.heading += (plane.heading - cam.heading) * Math.min(1, dt * 8);
  cam.pitch += (plane.pitch * 0.65 - cam.pitch) * Math.min(1, dt * 8);
  cam.roll += (plane.roll * 0.55 - cam.roll) * Math.min(1, dt * 8);
  cam.fov = VIEW.fov + Math.max(0, plane.speed - 80) * 0.7;
}

export function projectPoint(wx, wy, wz, cam, w, h) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;

  // Rotate by -heading around Y
  const ch = Math.cos(-cam.heading);
  const sh = Math.sin(-cam.heading);
  const rx = dx * ch + dz * sh;
  const rz = -dx * sh + dz * ch;

  // Rotate by -pitch around X
  const cp = Math.cos(-cam.pitch);
  const sp = Math.sin(-cam.pitch);
  const py = dy * cp - rz * sp;
  const pz = dy * sp + rz * cp;

  if (pz <= 5) return null;

  // Rotate by -roll around Z
  const cr = Math.cos(-cam.roll);
  const sr = Math.sin(-cam.roll);
  const sx = rx * cr - py * sr;
  const sy = rx * sr + py * cr;

  const scale = cam.fov / pz;
  return {
    x: w * 0.5 + sx * scale,
    y: h * 0.5 - sy * scale,
    z: pz,
    scale,
  };
}

function drawSkyAndMountains(ctx, cam, w, h) {
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-cam.roll);
  const horizonShift = Math.tan(cam.pitch) * cam.fov;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, -h * 0.9, 0, horizonShift + 40);
  skyGrad.addColorStop(0, PALETTE.skyTop);
  skyGrad.addColorStop(0.58, PALETTE.skyMid);
  skyGrad.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-w, -h * 1.4, w * 2, h * 1.6 + horizonShift);

  // Ground haze below horizon matching distant valley foliage
  const groundGrad = ctx.createLinearGradient(0, horizonShift - 10, 0, h * 1.2);
  groundGrad.addColorStop(0, '#5a6e4c');
  groundGrad.addColorStop(0.25, '#46613e');
  groundGrad.addColorStop(1, '#263829');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(-w, horizonShift - 10, w * 2, h * 1.5);

  // Sun disc & glow
  const sunAngle = 0.35 - cam.heading;
  const sunX = Math.sin(sunAngle) * cam.fov * 0.95;
  const sunY = horizonShift - 145;
  const sunRad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  sunRad.addColorStop(0, PALETTE.sunCore);
  sunRad.addColorStop(0.25, PALETTE.sunGlow);
  sunRad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = sunRad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fill();

  // Drifting high clouds
  ctx.fillStyle = 'rgba(255, 245, 232, 0.34)';
  for (let i = -3; i <= 3; i += 1) {
    const cx = ((i * 290 - cam.heading * 340) % (w * 1.6)) + (i % 2) * 40;
    const cy = horizonShift - 190 - (Math.abs(i) % 3) * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 110, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - 48, cy + 6, 65, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 52, cy + 5, 72, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant mountain ridge silhouette
  ctx.fillStyle = '#475c78';
  ctx.beginPath();
  ctx.moveTo(-w, horizonShift + 20);
  for (let x = -w; x <= w; x += 48) {
    const worldAngle = x / cam.fov + cam.heading;
    const peak =
      Math.sin(worldAngle * 5.2) * 26 +
      Math.cos(worldAngle * 11.7) * 14 +
      Math.sin(worldAngle * 23.1) * 7 +
      36;
    ctx.lineTo(x, horizonShift - Math.max(8, peak));
  }
  ctx.lineTo(w, horizonShift + 20);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function quadColor(terrain, x, z, hAvg) {
  if (terrain.isRiver(x, z)) {
    return '#2e6f9e';
  }
  if (hAvg > 145) {
    return hAvg > 185 ? '#7c8896' : '#4a614d';
  }
  const patch = ((Math.floor(x / 120) + Math.floor(z / 120)) & 1) === 0;
  if (Math.abs(x) < 280) {
    return patch ? '#5b8246' : '#6c8d4d';
  }
  return patch ? '#426b3c' : '#4f7642';
}

function drawTerrainGrid(ctx, cam, terrain, w, h) {
  const cell = TERRAIN.cellSize;
  const centerDist = 820;
  const cx = Math.floor((cam.x + Math.sin(cam.heading) * centerDist) / cell) * cell;
  const cz = Math.floor((cam.z + Math.cos(cam.heading) * centerDist) / cell) * cell;
  const half = 16;

  const quads = [];
  for (let gz = -half; gz < half; gz += 1) {
    for (let gx = -half; gx < half; gx += 1) {
      const x0 = cx + gx * cell;
      const z0 = cz + gz * cell;
      const x1 = x0 + cell;
      const z1 = z0 + cell;
      const midX = x0 + cell * 0.5;
      const midZ = z0 + cell * 0.5;
      const distSq = (midX - cam.x) ** 2 + (midZ - cam.z) ** 2;
      if (distSq > TERRAIN.drawDistance ** 2) continue;

      const y00 = terrain.heightAt(x0, z0);
      const y10 = terrain.heightAt(x1, z0);
      const y11 = terrain.heightAt(x1, z1);
      const y01 = terrain.heightAt(x0, z1);

      const p00 = projectPoint(x0, y00, z0, cam, w, h);
      const p10 = projectPoint(x1, y10, z0, cam, w, h);
      const p11 = projectPoint(x1, y11, z1, cam, w, h);
      const p01 = projectPoint(x0, y01, z1, cam, w, h);
      if (!p00 || !p10 || !p11 || !p01) continue;

      const hAvg = (y00 + y10 + y11 + y01) * 0.25;
      quads.push({
        distSq,
        p00,
        p10,
        p11,
        p01,
        color: quadColor(terrain, midX, midZ, hAvg),
      });
    }
  }

  quads.sort((a, b) => b.distSq - a.distSq);

  for (let i = 0; i < quads.length; i += 1) {
    const q = quads[i];
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.moveTo(q.p00.x, q.p00.y);
    ctx.lineTo(q.p10.x, q.p10.y);
    ctx.lineTo(q.p11.x, q.p11.y);
    ctx.lineTo(q.p01.x, q.p01.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, cam, w, h) {
  const hw = TERRAIN.runwayWidth * 0.5;
  const y = TERRAIN.runwayElevation + 0.35;
  const z0 = TERRAIN.runwayZStart;
  const z1 = z0 + TERRAIN.runwayLength;

  // Draw runway in segments so close/far clipping is smooth
  const segs = 8;
  const segLen = (z1 - z0) / segs;
  for (let i = segs - 1; i >= 0; i -= 1) {
    const sz0 = z0 + i * segLen;
    const sz1 = sz0 + segLen;
    const a = projectPoint(-hw, y, sz0, cam, w, h);
    const b = projectPoint(hw, y, sz0, cam, w, h);
    const c = projectPoint(hw, y, sz1, cam, w, h);
    const d = projectPoint(-hw, y, sz1, cam, w, h);
    if (!a || !b || !c || !d) continue;

    ctx.fillStyle = '#2d333d';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();

    // Side edge lines
    ctx.strokeStyle = '#e8edf2';
    ctx.lineWidth = Math.max(1, a.scale * 1.4);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(d.x, d.y);
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();

    // Centerline dashes
    const m0 = projectPoint(0, y + 0.1, sz0 + segLen * 0.2, cam, w, h);
    const m1 = projectPoint(0, y + 0.1, sz0 + segLen * 0.75, cam, w, h);
    if (m0 && m1) {
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = Math.max(1.2, m0.scale * 1.8);
      ctx.beginPath();
      ctx.moveTo(m0.x, m0.y);
      ctx.lineTo(m1.x, m1.y);
      ctx.stroke();
    }
  }

  // Approach threshold PAPI lights
  const papiLights = [
    { x: -hw - 12, color: '#5ef09b' },
    { x: -hw - 22, color: '#5ef09b' },
    { x: hw + 12, color: '#ff5c6c' },
    { x: hw + 22, color: '#5ef09b' },
  ];
  for (let i = 0; i < papiLights.length; i += 1) {
    const l = papiLights[i];
    const p = projectPoint(l.x, y + 2, z0 + 18, cam, w, h);
    if (!p) continue;
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2.5, p.scale * 3.2), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, p, scale) {
  const th = 22 * scale * p.scale;
  const tw = 9 * scale * p.scale;
  if (th < 2) return;
  ctx.fillStyle = '#3b2c20';
  ctx.fillRect(p.x - tw * 0.15, p.y - th * 0.25, tw * 0.3, th * 0.25);
  ctx.fillStyle = '#254f30';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - th);
  ctx.lineTo(p.x - tw, p.y - th * 0.2);
  ctx.lineTo(p.x + tw, p.y - th * 0.2);
  ctx.closePath();
  ctx.fill();
}

function drawHouse(ctx, p, scale) {
  const s = 14 * scale * p.scale;
  if (s < 2) return;
  ctx.fillStyle = '#e7dec8';
  ctx.fillRect(p.x - s, p.y - s * 0.8, s * 2, s * 0.8);
  ctx.fillStyle = '#a84a38';
  ctx.beginPath();
  ctx.moveTo(p.x - s * 1.15, p.y - s * 0.8);
  ctx.lineTo(p.x, p.y - s * 1.45);
  ctx.lineTo(p.x + s * 1.15, p.y - s * 0.8);
  ctx.closePath();
  ctx.fill();
}

function drawRing(ctx, ring, isNext, terrain, cam, w, h, time) {
  const center = projectPoint(ring.x, ring.y, ring.z, cam, w, h);
  if (!center) return;

  const groundY = terrain.heightAt(ring.x, ring.z);
  const pLeft = projectPoint(ring.x - ring.radius * 0.72, ring.y - ring.radius * 0.65, ring.z, cam, w, h);
  const pLeftG = projectPoint(ring.x - ring.radius * 0.72, groundY, ring.z, cam, w, h);
  const pRight = projectPoint(ring.x + ring.radius * 0.72, ring.y - ring.radius * 0.65, ring.z, cam, w, h);
  const pRightG = projectPoint(ring.x + ring.radius * 0.72, groundY, ring.z, cam, w, h);

  // Support pylons
  ctx.strokeStyle = 'rgba(210, 220, 235, 0.55)';
  ctx.lineWidth = Math.max(1.2, center.scale * 2.2);
  if (pLeft && pLeftG) {
    ctx.beginPath();
    ctx.moveTo(pLeft.x, pLeft.y);
    ctx.lineTo(pLeftG.x, pLeftG.y);
    ctx.stroke();
  }
  if (pRight && pRightG) {
    ctx.beginPath();
    ctx.moveTo(pRight.x, pRight.y);
    ctx.lineTo(pRightG.x, pRightG.y);
    ctx.stroke();
  }

  const rPx = ring.radius * center.scale;
  if (rPx < 2) return;

  const pulse = isNext ? 1 + Math.sin(time * 6) * 0.05 : 1;
  const strokeColor = ring.cleared
    ? 'rgba(94, 240, 155, 0.55)'
    : ring.missed
      ? 'rgba(140, 150, 165, 0.35)'
      : isNext
        ? '#6be6ff'
        : '#ffb84d';

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(-cam.roll);

  // Outer glow
  if (isNext) {
    ctx.strokeStyle = 'rgba(107, 230, 255, 0.35)';
    ctx.lineWidth = Math.max(4, rPx * 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, rPx * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(2, rPx * 0.11);
  ctx.beginPath();
  ctx.arc(0, 0, rPx * pulse, 0, Math.PI * 2);
  ctx.stroke();

  if (isNext && rPx > 14) {
    ctx.fillStyle = '#eef7ff';
    ctx.font = `bold ${Math.max(10, Math.round(rPx * 0.28))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`R${ring.id}`, 0, -rPx - 8);
  }

  ctx.restore();
}

export function renderWorld(ctx, worldState, particles, cam, time, w, h) {
  const { terrain, rings, nextRingIndex } = worldState;

  drawSkyAndMountains(ctx, cam, w, h);
  drawTerrainGrid(ctx, cam, terrain, w, h);
  drawRunway(ctx, cam, w, h);

  // Collect depth-sorted objects (props, rings, particles)
  const drawables = [];

  for (let i = 0; i < terrain.props.length; i += 1) {
    const prop = terrain.props[i];
    const distSq = (prop.x - cam.x) ** 2 + (prop.z - cam.z) ** 2;
    if (distSq > 1650 * 1650) continue;
    const p = projectPoint(prop.x, prop.y, prop.z, cam, w, h);
    if (!p) continue;
    drawables.push({ distSq, kind: prop.kind, p, prop });
  }

  for (let i = 0; i < rings.length; i += 1) {
    const ring = rings[i];
    const distSq = (ring.x - cam.x) ** 2 + (ring.z - cam.z) ** 2;
    if (distSq > 2400 * 2400) continue;
    drawables.push({ distSq, kind: 'ring', ring, isNext: i === nextRingIndex });
  }

  for (let i = 0; i < particles.items.length; i += 1) {
    const pt = particles.items[i];
    const p = projectPoint(pt.x, pt.y, pt.z, cam, w, h);
    if (!p) continue;
    const distSq = (pt.x - cam.x) ** 2 + (pt.z - cam.z) ** 2;
    drawables.push({ distSq, kind: 'particle', p, pt });
  }

  drawables.sort((a, b) => b.distSq - a.distSq);

  for (let i = 0; i < drawables.length; i += 1) {
    const d = drawables[i];
    if (d.kind === 'tree') {
      drawTree(ctx, d.p, d.prop.scale);
    } else if (d.kind === 'house') {
      drawHouse(ctx, d.p, d.prop.scale);
    } else if (d.kind === 'ring') {
      drawRing(ctx, d.ring, d.isNext, terrain, cam, w, h, time);
    } else if (d.kind === 'particle') {
      const alpha = Math.max(0, d.pt.life / d.pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = d.pt.color;
      ctx.beginPath();
      ctx.arc(d.p.x, d.p.y, Math.max(1.5, d.pt.size * d.p.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
