// Chase-view prop aircraft renderer: tapered fuselage, dihedral wings,
// nav lights, cockpit canopy, landing gear, ground shadow, and spinning prop blur.

export function drawAircraft(ctx, plane, terrain, w, h) {
  const cx = w * 0.5;
  const cy = h * 0.56 - plane.pitch * 36;
  const groundY = terrain.heightAt(plane.x, plane.z);
  const agl = Math.max(0, plane.y - groundY);

  // Ground shadow when flying low
  if (agl < 160) {
    const shadowAlpha = Math.max(0, 0.36 * (1 - agl / 160));
    const shadowScale = Math.max(0.35, 1 - agl / 220);
    const sy = cy + 32 + Math.min(140, agl * 0.85);
    ctx.save();
    ctx.translate(cx, sy);
    ctx.scale(shadowScale, shadowScale * 0.35);
    ctx.fillStyle = `rgba(10, 16, 22, ${shadowAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 72, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.45);

  // Landing gear when deployed
  if (plane.gearDown) {
    ctx.strokeStyle = '#252b34';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-24, 8);
    ctx.lineTo(-32, 32);
    ctx.moveTo(24, 8);
    ctx.lineTo(32, 32);
    ctx.stroke();

    ctx.fillStyle = '#15181e';
    ctx.beginPath();
    ctx.ellipse(-32, 34, 6, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(32, 34, 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main wings (swept bush/sport wing with dihedral)
  const wingGrad = ctx.createLinearGradient(0, -10, 0, 14);
  wingGrad.addColorStop(0, '#f4f6f9');
  wingGrad.addColorStop(1, '#b8c3d0');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-124, -10);
  ctx.lineTo(-120, 4);
  ctx.lineTo(-14, 12);
  ctx.lineTo(14, 12);
  ctx.lineTo(120, 4);
  ctx.lineTo(124, -10);
  ctx.lineTo(14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent wing stripes (orange-red)
  ctx.fillStyle = '#e0563c';
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(-102, -5);
  ctx.lineTo(-98, 2);
  ctx.lineTo(-42, 6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(102, -5);
  ctx.lineTo(98, 2);
  ctx.lineTo(42, 6);
  ctx.closePath();
  ctx.fill();

  // Wingtip navigation lights (red port, green starboard)
  ctx.fillStyle = '#ff4757';
  ctx.beginPath();
  ctx.arc(-122, -4, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2ed573';
  ctx.beginPath();
  ctx.arc(122, -4, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal stabilizer
  ctx.fillStyle = '#dce3ec';
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.lineTo(-46, -18);
  ctx.lineTo(-42, -9);
  ctx.lineTo(42, -9);
  ctx.lineTo(46, -18);
  ctx.lineTo(6, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuselage body
  const fuseGrad = ctx.createLinearGradient(0, -18, 0, 18);
  fuseGrad.addColorStop(0, '#ffffff');
  fuseGrad.addColorStop(0.55, '#d6dee8');
  fuseGrad.addColorStop(1, '#7c8b9e');
  ctx.fillStyle = fuseGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cockpit canopy
  const canopyGrad = ctx.createLinearGradient(0, -22, 0, -4);
  canopyGrad.addColorStop(0, '#72c5f0');
  canopyGrad.addColorStop(1, '#1c3e5e');
  ctx.fillStyle = canopyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -10, 10, 9, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Vertical tail fin & rudder
  ctx.fillStyle = '#e0563c';
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(0, -38);
  ctx.lineTo(3, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail beacon
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(0, -38, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Spinning propeller blur disc & blades
  ctx.save();
  ctx.translate(0, 3);
  ctx.fillStyle = 'rgba(220, 232, 245, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(plane.propAngle);
  ctx.strokeStyle = 'rgba(40, 48, 60, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.stroke();

  // Spinner cone
  ctx.fillStyle = '#cfd8e3';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
