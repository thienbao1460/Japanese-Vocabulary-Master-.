/**
 * Lightweight Web Audio API ambient Japanese soundscapes (synthesized live in browser).
 * Clearly presented as generated ambient audio — zero external streaming links required.
 */

export interface AmbientPreset {
  id: string;
  name: string;
  subtitle: string;
}

export const AMBIENT_PRESETS: AmbientPreset[] = [
  { id: 'builtin_koto', name: 'Koto Ngũ Cung', subtitle: 'Âm thanh tổng hợp nhẹ nhàng' },
  { id: 'builtin_rain', name: 'Mưa Nhẹ Kyoto', subtitle: 'Tiếng mưa tổng hợp thư giãn' },
  { id: 'builtin_furin', name: 'Chuông Gió Furin', subtitle: 'Giai điệu chuông thanh tĩnh' },
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private activeId: string | null = null;
  private volume = 0.45;

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.06);
    }
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // already stopped
      }
      this.noiseSource = null;
    }
    this.activeId = null;
  }

  private playPluck(freq: number, duration: number, type: OscillatorType = 'triangle', gainAmt = 0.25) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainAmt, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  play(presetId: string) {
    this.stop();
    this.ensureContext();
    this.activeId = presetId;

    if (presetId === 'builtin_koto') {
      // Japanese Yo pentatonic scale (D4, E4, G4, A4, B4, D5, E5, G5)
      const notes = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
      let step = 0;
      const playNote = () => {
        const freq = notes[(step * 3 + Math.floor(Math.random() * 2)) % notes.length];
        this.playPluck(freq, 2.2, 'triangle', 0.22);
        if (step % 4 === 0) {
          this.playPluck(freq / 2, 3.0, 'sine', 0.12);
        }
        step++;
      };
      playNote();
      this.timerId = window.setInterval(playNote, 1150);
      return;
    }

    if (presetId === 'builtin_rain' && this.ctx && this.masterGain) {
      const sampleRate = this.ctx.sampleRate;
      const bufferSize = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.03) * 0.7;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1150;

      const rainGain = this.ctx.createGain();
      rainGain.gain.value = 0.32;

      noise.connect(filter);
      filter.connect(rainGain);
      rainGain.connect(this.masterGain);
      noise.start();
      this.noiseSource = noise;

      // Occasional soft chord drop
      this.timerId = window.setInterval(() => {
        const chord = [261.63, 329.63, 392.0, 493.88];
        const f = chord[Math.floor(Math.random() * chord.length)];
        this.playPluck(f, 3.8, 'sine', 0.08);
      }, 3600);
      return;
    }

    if (presetId === 'builtin_furin') {
      const chimes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
      const strike = () => {
        const f = chimes[Math.floor(Math.random() * chimes.length)];
        this.playPluck(f, 3.2, 'sine', 0.14);
        this.playPluck(f * 2.01, 1.4, 'sine', 0.04);
      };
      strike();
      this.timerId = window.setInterval(strike, 2200);
    }
  }

  getActiveId() {
    return this.activeId;
  }
}

export const ambientAudio = new AmbientAudioEngine();
