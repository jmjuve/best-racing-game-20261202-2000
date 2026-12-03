// Sunset Sprint: sound — every sound is synthesized with WebAudio, no audio files.
// Engine hum follows speed, tyres hiss on a drift, beeps count the start down.

export function makeAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };
  return audio;
}

export function ensureAudio(audio) {
  if (audio.started) {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;

    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 60;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 700;
    engine.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engine.start();

    // Skid: looped filtered noise.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1400;
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0.0;
    noise.connect(noiseFilter);
    noiseFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    noise.start();

    audio.engine = engine;
    audio.engineGain = engineGain;
    audio.skid = noise;
    audio.skidGain = skidGain;
    audio.started = true;
  } catch {
    // Sound is garnish: a browser without audio still plays the game.
  }
}

export function updateEngineSound(audio, speedRatio, drifting, racing) {
  if (!audio.started || audio.muted) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return;
  }
  const target = racing ? 0.045 + speedRatio * 0.05 : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.1);
  audio.engine.frequency.setTargetAtTime(55 + speedRatio * 190, audio.ctx.currentTime, 0.08);
  audio.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, audio.ctx.currentTime, 0.05);
}

export function beep(audio, high) {
  if (!audio.started || audio.muted) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = high ? 880 : 440;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}

export function fanfare(audio) {
  if (!audio.started || audio.muted) return;
  const ctx = audio.ctx;
  [523, 659, 784, 1047].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.13;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}
