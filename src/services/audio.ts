import { AmbientSoundType } from '../types/settings';

/**
 * Web Audio synthesizer & offline ambient sound engine for NOVA Desktop Buddy.
 * Generates calm, serene, non-intrusive sound cues and background focus ambience.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private ambientSource: AudioNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientLfo: OscillatorNode | null = null;
  private currentAmbientType: AmbientSoundType = 'none';

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Ultra-soft, warm soothing chime (default notification cue)
   */
  playChime(volume = 0.35) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [261.63, 329.63, 392.0];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(580, start);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.11), start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  /**
   * Soft warm piano arpeggio
   */
  playPiano(volume = 0.4) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [246.94, 293.66, 369.99];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(640, start);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.11), start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.25);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 1.3);
    });
  }

  /**
   * Gentle, rounded water droplet cue
   */
  playWaterDrop(volume = 0.45) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(780, now);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.13);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.14), now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Warm, muted resonant bell
   */
  playGentleBell(volume = 0.45) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(560, now);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(349.23, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.14), now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 1.5);
  }

  /**
   * Soothing warm harp tone for bedtime
   */
  playBedtime(volume = 0.45) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [293.66, 349.23, 440.0];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.17;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, start);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.11), start + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  /**
   * Gentle warm completion cue
   */
  playSuccess(volume = 0.45) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [392.0, 523.25];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, start);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.12), start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  /**
   * Subtle soft bubble click feedback
   */
  playClick(volume = 0.2) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, now);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.005, volume * 0.11), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Tiny, soft, warm character chirp played when Wino displays a message
   */
  playBuddyVoiceChirp(volume = 0.35) {
    const ctx = this.initCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { f0: 420, f1: 530, delay: 0, dur: 0.06 },
      { f0: 500, f1: 610, delay: 0.06, dur: 0.065 },
    ];

    notes.forEach(({ f0, f1, delay, dur }) => {
      const start = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, start);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(Math.max(0.01, volume * 0.1), start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + dur + 0.015);
    });
  }

  playCustomAudio(dataUrl: string, volume = 0.5) {
    try {
      const audio = new Audio(dataUrl);
      audio.volume = Math.min(1, Math.max(0, volume));
      audio.play().catch(() => {
        this.playChime(volume);
      });
    } catch {
      this.playChime(volume);
    }
  }

  playSoundByType(type: string | undefined, volume = 0.5, customDataUrl?: string) {
    if (type === 'custom' && customDataUrl) {
      this.playCustomAudio(customDataUrl, volume);
      return;
    }

    switch (type) {
      case 'water':
        this.playWaterDrop(volume);
        break;
      case 'gentle':
      case 'bell':
        this.playGentleBell(volume);
        break;
      case 'harp':
        this.playBedtime(volume);
        break;
      case 'piano':
        this.playPiano(volume);
        break;
      case 'chime':
      default:
        this.playChime(volume);
        break;
    }
  }

  /**
   * Offline procedural ambient sound generator for focus/study sessions
   */
  startAmbient(type: AmbientSoundType, volume = 0.3) {
    this.stopAmbient();
    if (type === 'none') return;

    const ctx = this.initCtx();
    if (!ctx) return;

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    // Generate soft pink/brown noise
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = output[i];
      output[i] *= type === 'rain' ? 2.5 : 3.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    if (type === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.45;
    } else if (type === 'cafe') {
      filter.type = 'lowpass';
      filter.frequency.value = 550;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume * 0.25, ctx.currentTime + 0.8);

    // Subtle organic wave LFO so ambience breathes naturally
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = type === 'rain' ? 0.14 : 0.08;
    lfoGain.gain.value = volume * 0.04;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.ambientSource = noise;
    this.ambientGain = gain;
    this.ambientLfo = lfo;
    this.currentAmbientType = type;
  }

  setAmbientVolume(volume: number) {
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(volume * 0.25, this.ctx.currentTime, 0.15);
    }
  }

  getCurrentAmbientType(): AmbientSoundType {
    return this.currentAmbientType;
  }

  stopAmbient() {
    try {
      if (this.ambientSource && 'stop' in this.ambientSource) {
        (this.ambientSource as AudioBufferSourceNode).stop();
      }
      if (this.ambientLfo) {
        this.ambientLfo.stop();
      }
    } catch {
      // ignore if already stopped
    }
    this.ambientSource = null;
    this.ambientGain = null;
    this.ambientLfo = null;
    this.currentAmbientType = 'none';
  }
}

export const soundEngine = new SoundEngine();
