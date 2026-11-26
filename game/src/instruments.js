// Lit analog-style cockpit HUD: heading compass strip, mission banner,
// airspeed dial, artificial horizon, altimeter, VSI, and throttle/fuel/hull bars.

import { PALETTE, PHYSICS } from './config.js';

function drawDialBase(ctx, cx, cy, r, title) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle backlit inner rim
  ctx.strokeStyle = 'rgba(107, 230, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(180, 210, 240, 0.85)';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, cx, cy - 14);
  ctx.restore();
}

function drawNeedle(ctx, cx, cy, angle, len, color = PALETTE.hudAmber) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(len, 0);
  ctx.stroke();
  ctx.fillStyle = '#eef5ff';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAirspeedDial(ctx, cx, cy, r, plane) {
  drawDialBase(ctx, cx, cy, r, 'IAS KT');
  const minA = Math.PI * 0.75;
  const maxA = Math.PI * 2.25;
  const frac = Math.max(0, Math.min(1, (plane.speed - 30) / 160));
  const angle = minA + frac * (maxA - minA);

  // Stall red arc & green cruise arc
  ctx.lineWidth = 4;
  ctx.strokeStyle = PALETTE.hudRed;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, minA, minA + 0.18 * (maxA - minA));
  ctx.stroke();

  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, minA + 0.2 * (maxA - minA), minA + 0.78 * (maxA - minA));
  ctx.stroke();

  drawNeedle(ctx, cx, cy, angle, r - 12, plane.stalling ? PALETTE.hudRed : PALETTE.hudAmber);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(plane.speed)}`, cx, cy + r - 14);
}

function drawAttitudeDial(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchOffset = plane.pitch * 38;

  // Sky & ground halves
  ctx.fillStyle = '#2c6aa0';
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchOffset, r * 3, r * 1.5);
  ctx.fillStyle = '#6f4e37';
  ctx.fillRect(-r * 1.5, pitchOffset, r * 3, r * 1.5);

  // Horizon & pitch bars
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, pitchOffset);
  ctx.lineTo(r, pitchOffset);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  for (let p = -20; p <= 20; p += 10) {
    if (p === 0) continue;
    const py = pitchOffset + p * 1.1;
    ctx.beginPath();
    ctx.moveTo(-14, py);
    ctx.lineTo(14, py);
    ctx.stroke();
  }
  ctx.restore();

  // Outer bezel + fixed aircraft reference
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy);
  ctx.lineTo(cx - 6, cy);
  ctx.lineTo(cx, cy + 5);
  ctx.lineTo(cx + 6, cy);
  ctx.lineTo(cx + 18, cy);
  ctx.stroke();
}

function drawAltimeterDial(ctx, cx, cy, r, plane, terrain) {
  drawDialBase(ctx, cx, cy, r, 'ALT FT');
  const altFeet = Math.max(0, Math.round(plane.y * PHYSICS.feetPerUnit));
  const aglFeet = Math.max(0, Math.round((plane.y - terrain.heightAt(plane.x, plane.z)) * PHYSICS.feetPerUnit));

  const angle = -Math.PI * 0.5 + ((altFeet % 1000) / 1000) * Math.PI * 2;
  drawNeedle(ctx, cx, cy, angle, r - 12, PALETTE.hudCyan);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${altFeet}`, cx, cy + r - 18);
  ctx.fillStyle = aglFeet < 180 ? PALETTE.hudAmber : 'rgba(170, 215, 255, 0.85)';
  ctx.font = '10px monospace';
  ctx.fillText(`AGL ${aglFeet}`, cx, cy + r - 7);
}

function drawVsiDial(ctx, cx, cy, r, plane) {
  drawDialBase(ctx, cx, cy, r, 'VSI FPM');
  const fpm = Math.round(plane.vsi * 60);
  const clamped = Math.max(-1500, Math.min(1500, fpm));
  const angle = Math.PI + (clamped / 1500) * (Math.PI * 0.7);
  drawNeedle(ctx, cx, cy, angle, r - 12, fpm < -550 ? PALETTE.hudRed : PALETTE.hudGreen);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${fpm >= 0 ? '+' : ''}${fpm}`, cx, cy + r - 14);
}

function drawCompassStrip(ctx, w, plane, target) {
  const boxW = 360;
  const boxH = 38;
  const x0 = w * 0.5 - boxW * 0.5;
  const y0 = 14;

  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x0, y0, boxW, boxH, 8);
  ctx.fill();
  ctx.stroke();

  const hdgDeg = ((plane.heading * 180) / Math.PI + 360) % 360;
  const targetAngle = Math.atan2(target.x - plane.x, target.z - plane.z);
  const targetDeg = ((targetAngle * 180) / Math.PI + 360) % 360;

  ctx.beginPath();
  ctx.rect(x0 + 8, y0, boxW - 16, boxH);
  ctx.clip();

  const pxPerDeg = 3.2;
  for (let deg = 0; deg < 360; deg += 10) {
    let diff = deg - hdgDeg;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) > 58) continue;

    const tx = w * 0.5 + diff * pxPerDeg;
    ctx.strokeStyle = 'rgba(200, 225, 255, 0.5)';
    ctx.beginPath();
    ctx.moveTo(tx, y0 + 26);
    ctx.lineTo(tx, y0 + 34);
    ctx.stroke();

    if (deg % 30 === 0) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : `${deg}`;
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, tx, y0 + 20);
    }
  }

  // Target bearing bug
  let diff = targetDeg - hdgDeg;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  const bugX = Math.max(x0 + 14, Math.min(x0 + boxW - 14, w * 0.5 + diff * pxPerDeg));
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.beginPath();
  ctx.moveTo(bugX, y0 + 34);
  ctx.lineTo(bugX - 5, y0 + 24);
  ctx.lineTo(bugX + 5, y0 + 24);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Digital heading pill
  ctx.fillStyle = '#0c1522';
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 28, y0 + boxH - 4, 56, 18, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(hdgDeg)).padStart(3, '0')}°`, w * 0.5, y0 + boxH + 9);
}

function drawVerticalBar(ctx, x, y, barW, barH, frac, label, valueText, fillColor) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, barW, barH, 6);
  ctx.fill();
  ctx.stroke();

  const innerH = (barH - 38) * Math.max(0, Math.min(1, frac));
  ctx.fillStyle = fillColor;
  ctx.fillRect(x + 6, y + barH - 20 - innerH, barW - 12, innerH);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + barW * 0.5, y + 13);
  ctx.font = 'bold 10px monospace';
  ctx.fillText(valueText, x + barW * 0.5, y + barH - 6);
}

export function drawInstruments(ctx, world, w, h) {
  const { plane, terrain, ringsCleared, rings, bannerText, scoreBreakdown } = world.state;
  const target = world.getActiveTarget();

  drawCompassStrip(ctx, w, plane, target);

  // Mission Banner (top-left)
  const dist = Math.round(Math.hypot(target.x - plane.x, target.z - plane.z));
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(16, 14, 340, 62, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudCyan;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(bannerText, 28, 35);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '12px monospace';
  ctx.fillText(`RINGS ${ringsCleared}/${rings.length}   TGT ${target.label} (${dist}m)`, 28, 55);

  // Gear indicator pill
  ctx.fillStyle = plane.gearDown ? PALETTE.hudGreen : 'rgba(255, 184, 77, 0.25)';
  ctx.strokeStyle = plane.gearDown ? PALETTE.hudGreen : PALETTE.hudAmber;
  ctx.beginPath();
  ctx.roundRect(28, 82, 108, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = plane.gearDown ? '#081a10' : PALETTE.hudAmber;
  ctx.font = 'bold 11px monospace';
  ctx.fillText(plane.gearDown ? 'GEAR: DOWN' : 'GEAR: UP [G]', 38, 97);

  // Approach glideslope & centerline guidance
  if (world.state.phase === 'approach' && !plane.onGround) {
    const xErr = plane.x - target.x;
    const alignText = Math.abs(xErr) < 22 ? 'LOC: ON' : xErr < 0 ? 'LOC: RIGHT' : 'LOC: LEFT';
    const distRw = Math.max(40, target.z - plane.z);
    const idealY = target.y + distRw * 0.085;
    const yErr = plane.y - idealY;
    const glideText = Math.abs(yErr) < 14 ? 'GS: ON' : yErr > 0 ? 'GS: HIGH' : 'GS: LOW';
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.strokeStyle = PALETTE.hudCyan;
    ctx.beginPath();
    ctx.roundRect(144, 82, 184, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudCyan;
    ctx.fillText(`${alignText}  ${glideText}`, 152, 97);
  }

  // Score & controls (top-right)
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.beginPath();
  ctx.roundRect(w - 236, 14, 220, 56, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${scoreBreakdown.rings}`, w - 28, 36);
  ctx.fillStyle = 'rgba(200, 220, 245, 0.82)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('[P] Pause  [M] Mute  [R] Reset', w - 28, 56);

  // Stall warning
  if (plane.stalling && !plane.onGround) {
    ctx.fillStyle = 'rgba(255, 60, 80, 0.85)';
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - 70, 82, 140, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN', w * 0.5, 99);
  }

  // Bottom 4 Analog Instruments
  const dialY = h - 64;
  const dialR = 48;
  const centerX = w * 0.5;
  drawAirspeedDial(ctx, centerX - 180, dialY, dialR, plane);
  drawAttitudeDial(ctx, centerX - 60, dialY, dialR, plane);
  drawAltimeterDial(ctx, centerX + 60, dialY, dialR, plane, terrain);
  drawVsiDial(ctx, centerX + 180, dialY, dialR, plane);

  // Side Bars (Throttle, Fuel, Hull)
  drawVerticalBar(ctx, 20, h - 134, 54, 114, plane.throttle, 'THR', `${Math.round(plane.throttle * 100)}%`, PALETTE.hudAmber);
  drawVerticalBar(
    ctx,
    84,
    h - 134,
    54,
    114,
    plane.fuel / 100,
    'FUEL',
    `${Math.round(plane.fuel)}%`,
    plane.fuel < 20 ? PALETTE.hudRed : PALETTE.hudCyan,
  );
  drawVerticalBar(
    ctx,
    w - 74,
    h - 134,
    54,
    114,
    plane.hull / 100,
    'HULL',
    `${Math.round(plane.hull)}%`,
    plane.hull < 35 ? PALETTE.hudRed : PALETTE.hudGreen,
  );
}
