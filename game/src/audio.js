// Ember Ridge Grand Prix — sound, synthesised only.
// One clear job: every sound the game makes, built with WebAudio, no files.
export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineGain = null, engineFilter = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function beep(freq, dur, type, vol, when = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq || 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(); src.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted() { return muted; },
    // Engine hum follows speed: pitch and volume rise with the car.
    engine(speedRatio, drifting) {
      if (!ensure() || muted || !engineGain) return;
      const target = 0.05 + speedRatio * 0.075 + (drifting ? 0.02 : 0);
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.08);
      engineFilter.frequency.setTargetAtTime(320 + speedRatio * 900, ctx.currentTime, 0.1);
    },
    engineOff() { if (engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.2); },
    driftNoise() { noiseBurst(0.25, 0.1, 1400); },
    scrape() { noiseBurst(0.12, 0.14, 2600); },
    boost() { noiseBurst(0.4, 0.16, 500); beep(220, 0.35, 'sawtooth', 0.1); },
    lapChime() { beep(660, 0.16, 'sine', 0.22); beep(990, 0.24, 'sine', 0.22, 0.14); },
    finishFanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.32, 'triangle', 0.24, i * 0.16));
      beep(1319, 0.6, 'triangle', 0.24, 0.68);
    },
  };
}
