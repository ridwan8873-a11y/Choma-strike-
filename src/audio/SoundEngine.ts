/**
 * Procedural Web Audio Sound Engine for Chroma Strike 3D
 * Generates all sound effects dynamically without any external audio files.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume: number = 0.7;
  private initialized: boolean = false;

  public init(): void {
    if (this.initialized && this.ctx && this.ctx.state !== 'closed') return;
    try {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxClass) return;
      this.ctx = new AudioCtxClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createSharedNoiseBuffer(1.0);
      this.initialized = true;
    } catch {
      // AudioContext could be blocked until user gesture
    }
  }

  public resume(): void {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      try {
        this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      } catch {
        // Ignored
      }
    }
  }

  private canPlay(): boolean {
    this.resume();
    return Boolean(this.ctx && this.masterGain && this.ctx.state === 'running');
  }

  public playPistol(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(800, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.12);

      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = this.getNoiseBuffer();
      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(2000, t);
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.3, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.masterGain);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.13);
      noiseSource.start(t, 0, 0.09);
    } catch {
      // Ignored
    }
  }

  public playRifle(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(450, t);
      osc.frequency.exponentialRampToValueAtTime(60, t + 0.09);

      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = this.getNoiseBuffer();
      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'highpass';
      noiseFilter.frequency.setValueAtTime(1200, t);
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.25, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.masterGain);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.1);
      noiseSource.start(t, 0, 0.06);
    } catch {
      // Ignored
    }
  }

  public playShotgun(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(180, t);
      subOsc.frequency.exponentialRampToValueAtTime(35, t + 0.28);
      subGain.gain.setValueAtTime(0.6, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      subOsc.connect(subGain);
      subGain.connect(this.masterGain);

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = this.getNoiseBuffer();
      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(2500, t);
      noiseFilter.frequency.exponentialRampToValueAtTime(400, t + 0.22);
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.masterGain);

      subOsc.start(t);
      subOsc.stop(t + 0.3);
      noiseSource.start(t, 0, 0.22);
    } catch {
      // Ignored
    }
  }

  public playSniper(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1600, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.35);
      gain.gain.setValueAtTime(0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(this.masterGain);

      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(220, t);
      sub.frequency.exponentialRampToValueAtTime(40, t + 0.4);
      subGain.gain.setValueAtTime(0.4, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

      sub.connect(subGain);
      subGain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.38);
      sub.start(t);
      sub.stop(t + 0.42);
    } catch {
      // Ignored
    }
  }

  public playRocketLaunch(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.linearRampToValueAtTime(320, t + 0.3);
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    } catch {
      // Ignored
    }
  }

  public playExplosion(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = this.getNoiseBuffer();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, t);
      filter.frequency.exponentialRampToValueAtTime(80, t + 0.6);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.6, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

      noiseSource.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      noiseSource.start(t, 0, 0.6);
    } catch {
      // Ignored
    }
  }

  public playHit(isHeadshot: boolean = false): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';

      if (isHeadshot) {
        osc.frequency.setValueAtTime(1400, t);
        osc.frequency.setValueAtTime(1800, t + 0.05);
        gain.gain.setValueAtTime(0.4, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.start(t);
        osc.stop(t + 0.2);
      } else {
        osc.frequency.setValueAtTime(950, t);
        gain.gain.setValueAtTime(0.25, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.start(t);
        osc.stop(t + 0.08);
      }

      osc.connect(gain);
      gain.connect(this.masterGain);
    } catch {
      // Ignored
    }
  }

  public playJump(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.12);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch {
      // Ignored
    }
  }

  public playJumpPad(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, t);
      osc.frequency.exponentialRampToValueAtTime(650, t + 0.25);
      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    } catch {
      // Ignored
    }
  }

  public playReload(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      [0, 0.25].forEach((offset) => {
        if (!this.ctx || !this.masterGain) return;
        const clickTime = t + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(500, clickTime);
        gain.gain.setValueAtTime(0.15, clickTime);
        gain.gain.exponentialRampToValueAtTime(0.001, clickTime + 0.05);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(clickTime);
        osc.stop(clickTime + 0.06);
      });
    } catch {
      // Ignored
    }
  }

  public playKill(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.15);
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.22);
    } catch {
      // Ignored
    }
  }

  public playPlayerHurt(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.15);
      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    } catch {
      // Ignored
    }
  }

  public playPlayerDeath(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.55);
      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, t);
      filter.frequency.exponentialRampToValueAtTime(100, t + 0.55);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.58);
    } catch {
      // Ignored
    }
  }

  public playSectorCapture(byInvaders: boolean): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const notes = byInvaders ? [392, 523.25, 659.25] : [330, 440, 587.33];
      notes.forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.32, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      // Ignored
    }
  }

  public playSectorAlarm(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [0, 0.16].forEach((offset) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(740, start);
        osc.frequency.setValueAtTime(560, start + 0.07);
        gain.gain.setValueAtTime(0.14, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 0.14);
      });
    } catch {
      // Ignored
    }
  }

  public playRoundStart(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.25);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.34);
    } catch {
      // Ignored
    }
  }

  public playRoundWin(victory: boolean): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const freqs = victory ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 293.66];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const s = t + idx * 0.11;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, s);
        gain.gain.setValueAtTime(0.3, s);
        gain.gain.exponentialRampToValueAtTime(0.001, s + 0.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(s);
        osc.stop(s + 0.38);
      });
    } catch {
      // Ignored
    }
  }

  public playFlagPickup(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [440, 587.33].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const s = t + i * 0.07;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, s);
        gain.gain.setValueAtTime(0.28, s);
        gain.gain.exponentialRampToValueAtTime(0.001, s + 0.18);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(s);
        osc.stop(s + 0.2);
      });
    } catch {
      // Ignored
    }
  }

  public playFlagCapture(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const s = t + i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, s);
        gain.gain.setValueAtTime(0.32, s);
        gain.gain.exponentialRampToValueAtTime(0.001, s + 0.28);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(s);
        osc.stop(s + 0.3);
      });
    } catch {
      // Ignored
    }
  }

  public playFlagReturn(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.18);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.22);
    } catch {
      // Ignored
    }
  }

  private getNoiseBuffer(): AudioBuffer {
    if (!this.noiseBuffer) {
      this.noiseBuffer = this.createSharedNoiseBuffer(1.0);
    }
    return this.noiseBuffer;
  }

  private createSharedNoiseBuffer(duration: number): AudioBuffer {
    const sampleRate = this.ctx?.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx!.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}

export const soundEngine = new SoundEngine();
