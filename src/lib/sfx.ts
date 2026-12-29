// Lightweight Web Audio API sound effects (zero external files, respects mute state)

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, durationSec: number, delaySec = 0, type: OscillatorType = 'sine', gain = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  vol.gain.setValueAtTime(0.0001, start);
  vol.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export function playSfx(kind: 'success' | 'error' | 'click' | 'reward', muted: boolean): void {
  if (muted) return;
  try {
    if (kind === 'success') {
      playTone(587.33, 0.14, 0, 'triangle', 0.07);
      playTone(880.0, 0.22, 0.09, 'triangle', 0.07);
    } else if (kind === 'reward') {
      playTone(523.25, 0.12, 0, 'triangle', 0.07);
      playTone(659.25, 0.12, 0.08, 'triangle', 0.07);
      playTone(783.99, 0.14, 0.16, 'triangle', 0.07);
      playTone(1046.5, 0.3, 0.24, 'triangle', 0.08);
    } else if (kind === 'error') {
      playTone(260, 0.16, 0, 'sawtooth', 0.04);
      playTone(210, 0.22, 0.11, 'sawtooth', 0.04);
    } else {
      playTone(620, 0.05, 0, 'sine', 0.04);
    }
  } catch {
    // Ignore audio context errors when browser blocks autoplay
  }
}
