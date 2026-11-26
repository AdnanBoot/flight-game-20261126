// Procedural WebAudio synthesizer: prop engine hum, wind rush, ring chime,
// gear clunk, stall warning beep, touchdown thud, and crash impact.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let stallCooldown = 0;

  function ensureStarted() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    // Engine hum (sawtooth through lowpass)
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 240;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();

    // Wind rush (filtered noise buffer)
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 480;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start();
  }

  function update(plane, active, dt) {
    if (!ctx || muted || !active) {
      if (engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (windGain) windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return;
    }
    const now = ctx.currentTime;
    const rpm = plane.fuel > 0 ? 0.25 + plane.throttle * 0.75 : 0.1;
    engineOsc.frequency.setTargetAtTime(42 + rpm * 64, now, 0.06);
    engineFilter.frequency.setTargetAtTime(180 + rpm * 340, now, 0.06);
    engineGain.gain.setTargetAtTime(0.055 + rpm * 0.055, now, 0.06);

    const speedNorm = Math.min(1, plane.speed / 170);
    windFilter.frequency.setTargetAtTime(300 + speedNorm * 950, now, 0.08);
    windGain.gain.setTargetAtTime(speedNorm * 0.045, now, 0.08);

    if (plane.stalling && !plane.onGround) {
      stallCooldown -= dt;
      if (stallCooldown <= 0) {
        playTone(880, 0.09, 'square', 0.06);
        stallCooldown = 0.42;
      }
    } else {
      stallCooldown = 0;
    }
  }

  function playTone(freq, duration, type = 'sine', volume = 0.12, endFreq = freq) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playRing(center) {
    if (center) {
      playTone(660, 0.16, 'triangle', 0.12);
      setTimeout(() => playTone(990, 0.24, 'triangle', 0.11), 65);
    } else {
      playTone(520, 0.18, 'triangle', 0.09);
    }
  }

  function playGear() {
    playTone(190, 0.12, 'sawtooth', 0.08, 120);
  }

  function playTouchdown() {
    playTone(115, 0.22, 'triangle', 0.16, 48);
  }

  function playCrash() {
    playTone(95, 0.55, 'sawtooth', 0.22, 28);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return {
    ensureStarted,
    update,
    playRing,
    playGear,
    playTouchdown,
    playCrash,
    toggleMute,
    get muted() {
      return muted;
    },
  };
}
