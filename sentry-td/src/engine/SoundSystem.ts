// Sound system with Web Audio API placeholders
// All sounds are synthesized — no external files needed.
// Replace synthesized sounds with real audio files by swapping the functions.

// ─── Audio context singleton ───────────────────────────────────────────────────

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// ─── Sound definitions ─────────────────────────────────────────────────────────

export interface SoundConfig {
  type: OscillatorType;
  frequency: number;
  frequencyEnd?: number;
  duration: number;
  volume: number;
  delay?: number;
  filterFreq?: number;
  filterQ?: number;
}

// ─── Synthesis helpers ─────────────────────────────────────────────────────────

function playTone(config: SoundConfig): void {
  const ctx = getContext();
  const now = ctx.currentTime + (config.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = config.type;
  osc.frequency.setValueAtTime(config.frequency, now);
  if (config.frequencyEnd) {
    osc.frequency.exponentialRampToValueAtTime(
      config.frequencyEnd,
      now + config.duration,
    );
  }

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(config.volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + config.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + config.duration);
}

function playNoise(duration: number, volume: number, filterFreq = 3000): void {
  const ctx = getContext();
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + duration);
  filter.Q.value = 2;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start();
  source.stop(ctx.currentTime + duration);
}

// ─── Public sound API ──────────────────────────────────────────────────────────

export function playSound(name: string): void {
  switch (name) {
    case 'shoot':
      playTone({ type: 'sine', frequency: 800, frequencyEnd: 400, duration: 0.08, volume: 0.08 });
      break;

    case 'hit':
      playTone({ type: 'square', frequency: 300, frequencyEnd: 100, duration: 0.06, volume: 0.06 });
      break;

    case 'kill':
      playTone({ type: 'sine', frequency: 600, frequencyEnd: 1200, duration: 0.15, volume: 0.1 });
      playTone({ type: 'sine', frequency: 800, frequencyEnd: 1400, duration: 0.1, volume: 0.07, delay: 0.05 });
      break;

    case 'explosion':
      playNoise(0.25, 0.15, 2000);
      playTone({ type: 'sine', frequency: 150, frequencyEnd: 30, duration: 0.3, volume: 0.12 });
      break;

    case 'place':
      playTone({ type: 'triangle', frequency: 500, frequencyEnd: 700, duration: 0.1, volume: 0.08 });
      break;

    case 'upgrade':
      playTone({ type: 'sine', frequency: 523, duration: 0.1, volume: 0.08 });
      playTone({ type: 'sine', frequency: 659, duration: 0.1, volume: 0.08, delay: 0.08 });
      playTone({ type: 'sine', frequency: 784, duration: 0.15, volume: 0.08, delay: 0.16 });
      break;

    case 'sell':
      playTone({ type: 'triangle', frequency: 400, frequencyEnd: 200, duration: 0.15, volume: 0.07 });
      break;

    case 'waveStart':
      playTone({ type: 'square', frequency: 440, duration: 0.12, volume: 0.06 });
      playTone({ type: 'square', frequency: 554, duration: 0.12, volume: 0.06, delay: 0.12 });
      playTone({ type: 'square', frequency: 659, duration: 0.2, volume: 0.06, delay: 0.24 });
      break;

    case 'levelComplete':
      playTone({ type: 'sine', frequency: 523, duration: 0.15, volume: 0.1 });
      playTone({ type: 'sine', frequency: 659, duration: 0.15, volume: 0.1, delay: 0.15 });
      playTone({ type: 'sine', frequency: 784, duration: 0.15, volume: 0.1, delay: 0.3 });
      playTone({ type: 'sine', frequency: 1047, duration: 0.3, volume: 0.1, delay: 0.45 });
      break;

    case 'gameOver':
      playTone({ type: 'sawtooth', frequency: 400, frequencyEnd: 80, duration: 0.6, volume: 0.1 });
      playTone({ type: 'sawtooth', frequency: 300, frequencyEnd: 60, duration: 0.5, volume: 0.08, delay: 0.2 });
      break;

    case 'baseHit':
      playNoise(0.3, 0.2, 1500);
      playTone({ type: 'sawtooth', frequency: 200, frequencyEnd: 50, duration: 0.4, volume: 0.12 });
      break;

    case 'save':
      playTone({ type: 'triangle', frequency: 880, duration: 0.08, volume: 0.05 });
      break;

    case 'error':
      playTone({ type: 'square', frequency: 200, duration: 0.15, volume: 0.08 });
      break;

    case 'slow':
      playTone({ type: 'sine', frequency: 1200, frequencyEnd: 600, duration: 0.2, volume: 0.05 });
      break;

    case 'pierce':
      playTone({ type: 'sawtooth', frequency: 1000, frequencyEnd: 200, duration: 0.12, volume: 0.06 });
      break;

    default:
      // Unknown sound — silently ignore
      break;
  }
}

// ─── Volume control ────────────────────────────────────────────────────────────

let masterVolume = 0.5;

export function setMasterVolume(vol: number): void {
  masterVolume = Math.max(0, Math.min(1, vol));
}

export function getMasterVolume(): number {
  return masterVolume;
}

// ─── Mute toggle ──────────────────────────────────────────────────────────────

let muted = false;

export function toggleMute(): boolean {
  muted = !muted;
  return muted;
}

export function isMuted(): boolean {
  return muted;
}
