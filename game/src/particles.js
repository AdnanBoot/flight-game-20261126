// Lightweight 3D particle system for ring-pass bursts, runway dust, and damage smoke.

export function createParticles() {
  const items = [];

  function spawnBurst(x, y, z, color = '#6be6ff', count = 22) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const speed = 16 + (i % 5) * 6;
      items.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        vz: ((i % 3) - 1) * 10,
        life: 0.75 + (i % 4) * 0.12,
        maxLife: 1.1,
        size: 5 + (i % 3) * 2,
        color,
      });
    }
  }

  function spawnTrail(x, y, z, color = 'rgba(215, 222, 230, 0.7)', size = 4) {
    items.push({
      x,
      y,
      z,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 3,
      vz: -6,
      life: 0.55,
      maxLife: 0.55,
      size,
      color,
    });
  }

  function step(dt) {
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const p = items[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      if (p.life <= 0) items.splice(i, 1);
    }
  }

  function clear() {
    items.length = 0;
  }

  return { items, spawnBurst, spawnTrail, step, clear };
}
