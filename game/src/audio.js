// Synthesized sound with WebAudio: the kick thump, the referee whistle, the
// crowd cheer when the ball crosses the line, the post ping and the tackle
// thud. No audio files; every sound is built from oscillators and noise.

let audioContext = null;
let crowdNoiseBuffer = null;

export function ensureAudioContext() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  audioContext = new AudioCtor();
  const length = audioContext.sampleRate * 2;
  crowdNoiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = crowdNoiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return audioContext;
}

export function playKickSound() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
  gain.gain.setValueAtTime(0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function playWhistleSound(blasts = 1) {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  for (let i = 0; i < blasts; i++) {
    const start = ctx.currentTime + i * 0.22;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
    gain.gain.setValueAtTime(0.09, start + 0.13);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.17);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.19);
  }
}

export function playCrowdCheerSound() {
  const ctx = ensureAudioContext();
  if (!ctx || !crowdNoiseBuffer) return;
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = crowdNoiseBuffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(700, now);
  filter.frequency.linearRampToValueAtTime(1100, now + 0.5);
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.4, now + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
  source.stop(now + 2.5);
}

export function playPostPingSound() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 1240;
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.52);
}

export function playTackleThudSound() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(95, now);
  osc.frequency.exponentialRampToValueAtTime(45, now + 0.09);
  gain.gain.setValueAtTime(0.35, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

export function playMatchEventSounds(events) {
  for (const event of events) {
    if (event === 'kick') playKickSound();
    else if (event === 'whistle') playWhistleSound(1);
    else if (event === 'goal') playWhistleSound(1);
    else if (event === 'cheer') playCrowdCheerSound();
    else if (event === 'post') playPostPingSound();
    else if (event === 'tackle') playTackleThudSound();
  }
}
