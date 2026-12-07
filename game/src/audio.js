// Every sound in the game, synthesised live with WebAudio: no audio files,
// no network, just oscillators and filtered noise.
export function createAudio() {
  return {
    context: null,
    muted: false,
    crowdGain: null,
    crowdSource: null,
  };
}

function ensureContext(audio) {
  if (audio.context) return audio.context;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.context = new Ctor();
  return audio.context;
}

/** Start the audio graph on the first user gesture; browsers need one. */
export function unlockAudio(audio) {
  const context = ensureContext(audio);
  if (context && context.state === 'suspended') void context.resume();
}

/** The low crowd bed that runs under play, swelling with excitement. */
export function startCrowdBed(audio) {
  const context = ensureContext(audio);
  if (!context || audio.crowdSource) return;
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.6;
  const gain = context.createGain();
  gain.gain.value = 0.015;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
  audio.crowdSource = source;
  audio.crowdGain = gain;
}

export function setCrowdLevel(audio, excitement) {
  if (audio.crowdGain && audio.context) {
    audio.crowdGain.gain.setTargetAtTime(0.012 + excitement * 0.05, audio.context.currentTime, 0.4);
  }
}

function tone(audio, frequency, duration, type, volume, slideTo) {
  const context = ensureContext(audio);
  if (!context || audio.muted) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, context.currentTime);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
  gain.gain.setValueAtTime(volume, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + duration + 0.02);
}

function noiseBurst(audio, duration, volume, frequency) {
  const context = ensureContext(audio);
  if (!context || audio.muted) return;
  const length = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 0.5;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
}

/** A boot thump when the ball is kicked. */
export function playKick(audio, hard) {
  tone(audio, hard ? 150 : 120, 0.12, 'sine', hard ? 0.35 : 0.2, 55);
}

/** A short referee whistle: one blast, or two for full time. */
export function playWhistle(audio, blasts) {
  for (let index = 0; index < blasts; index += 1) {
    const start = index * 0.35;
    const context = ensureContext(audio);
    if (!context || audio.muted) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(2350, context.currentTime + start);
    gain.gain.setValueAtTime(0.0001, context.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + start + 0.02);
    gain.gain.setValueAtTime(0.12, context.currentTime + start + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + 0.3);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(context.currentTime + start);
    oscillator.stop(context.currentTime + start + 0.32);
  }
}

/** The roar when the ball crosses the line. */
export function playGoalCheer(audio) {
  noiseBurst(audio, 1.6, 0.5, 700);
  tone(audio, 523, 0.5, 'triangle', 0.1);
  tone(audio, 659, 0.5, 'triangle', 0.1);
  tone(audio, 784, 0.7, 'triangle', 0.12);
}

/** A gasp and murmur when the keeper gets a hand to it. */
export function playSave(audio) {
  noiseBurst(audio, 0.5, 0.22, 900);
}

/** A soft thud when a tackle wins the ball. */
export function playTackle(audio) {
  tone(audio, 90, 0.1, 'sine', 0.25, 45);
  noiseBurst(audio, 0.12, 0.12, 300);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.crowdGain && audio.context) {
    audio.crowdGain.gain.setTargetAtTime(audio.muted ? 0 : 0.02, audio.context.currentTime, 0.1);
  }
  return audio.muted;
}
