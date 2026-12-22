/**
 * Procedural Web Audio Sound Engine for Chroma Strike 3D
 * Generates all sound effects dynamically without any external audio files.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private weaponGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume: number = 0.7;
  private musicVolume: number = 0.65;
  private sfxVolume: number = 0.85;
  private weaponVolume: number = 0.9;
  private uiVolume: number = 0.8;
  private isMuted: boolean = false;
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
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      this.weaponGain = this.ctx.createGain();
      this.weaponGain.gain.setValueAtTime(this.weaponVolume, this.ctx.currentTime);
      this.weaponGain.connect(this.masterGain);

      this.uiGain = this.ctx.createGain();
      this.uiGain.gain.setValueAtTime(this.uiVolume, this.ctx.currentTime);
      this.uiGain.connect(this.masterGain);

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
        this.masterGain.gain.setValueAtTime(
          this.isMuted ? 0 : this.volume,
          this.ctx.currentTime
        );
      } catch {
        // Ignored
      }
    }
  }

  public setAudioSettings(cfg: {
    masterVolume: number;
    musicVolume?: number;
    sfxVolume?: number;
    weaponVolume?: number;
    uiVolume?: number;
    isMuted?: boolean;
  }): void {
    this.volume = Math.max(0, Math.min(1, cfg.masterVolume));
    if (cfg.musicVolume !== undefined) {
      this.musicVolume = Math.max(0, Math.min(1, cfg.musicVolume));
    }
    if (cfg.sfxVolume !== undefined) {
      this.sfxVolume = Math.max(0, Math.min(1, cfg.sfxVolume));
    }
    if (cfg.weaponVolume !== undefined) {
      this.weaponVolume = Math.max(0, Math.min(1, cfg.weaponVolume));
    }
    if (cfg.uiVolume !== undefined) {
      this.uiVolume = Math.max(0, Math.min(1, cfg.uiVolume));
    }
    if (cfg.isMuted !== undefined) {
      this.isMuted = cfg.isMuted;
    }

    if (this.ctx && this.ctx.state !== 'closed') {
      const t = this.ctx.currentTime;
      try {
        this.masterGain?.gain.setValueAtTime(this.isMuted ? 0 : this.volume, t);
        this.musicGain?.gain.setValueAtTime(this.musicVolume, t);
        this.sfxGain?.gain.setValueAtTime(this.sfxVolume, t);
        this.weaponGain?.gain.setValueAtTime(this.weaponVolume, t);
        this.uiGain?.gain.setValueAtTime(this.uiVolume, t);
      } catch {
        // Ignored
      }
    }
  }

  private getBus(channel: 'music' | 'sfx' | 'weapon' | 'ui'): GainNode | null {
    if (channel === 'music') return this.musicGain ?? this.masterGain;
    if (channel === 'sfx') return this.sfxGain ?? this.masterGain;
    if (channel === 'weapon') return this.weaponGain ?? this.masterGain;
    return this.uiGain ?? this.masterGain;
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
      noiseGain.connect(this.getBus("weapon")!);

      osc.connect(gain);
      gain.connect(this.getBus("weapon")!);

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
      noiseGain.connect(this.getBus("weapon")!);

      osc.connect(gain);
      gain.connect(this.getBus("weapon")!);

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
      subGain.connect(this.getBus("weapon")!);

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
      noiseGain.connect(this.getBus("weapon")!);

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
      gain.connect(this.getBus("weapon")!);

      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(220, t);
      sub.frequency.exponentialRampToValueAtTime(40, t + 0.4);
      subGain.gain.setValueAtTime(0.4, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

      sub.connect(subGain);
      subGain.connect(this.getBus("weapon")!);

      osc.start(t);
      osc.stop(t + 0.38);
      sub.start(t);
      sub.stop(t + 0.42);
    } catch {
      // Ignored
    }
  }

  public playLegendarySniper(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // 1. Deep Sovereign Sub-Cannon Boom
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(190, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.58);
      subGain.gain.setValueAtTime(0.65, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      sub.connect(subGain);
      subGain.connect(this.getBus("weapon")!);

      // 2. Metallic Railgun Crack
      const crack = this.ctx.createOscillator();
      const crackGain = this.ctx.createGain();
      crack.type = 'sawtooth';
      crack.frequency.setValueAtTime(2200, t);
      crack.frequency.exponentialRampToValueAtTime(110, t + 0.28);
      crackGain.gain.setValueAtTime(0.42, t);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      crack.connect(crackGain);
      crackGain.connect(this.getBus("weapon")!);

      // 3. Astral Crystal Shimmer Tail (high harmonic fifth)
      const shimmerFreqs = [880, 1318.5, 1760];
      shimmerFreqs.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const s = t + idx * 0.018;
        const chime = this.ctx.createOscillator();
        const chimeGain = this.ctx.createGain();
        chime.type = 'triangle';
        chime.frequency.setValueAtTime(freq, s);
        chime.frequency.exponentialRampToValueAtTime(freq * 0.94, s + 0.55);
        chimeGain.gain.setValueAtTime(0.11, s);
        chimeGain.gain.exponentialRampToValueAtTime(0.001, s + 0.58);
        chime.connect(chimeGain);
        chimeGain.connect(this.getBus("weapon")!);
        chime.start(s);
        chime.stop(s + 0.6);
      });

      // 4. Crisp High-Frequency Air Rip
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, t);
      filter.frequency.exponentialRampToValueAtTime(480, t + 0.36);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.32, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.getBus("weapon")!);

      sub.start(t);
      sub.stop(t + 0.64);
      crack.start(t);
      crack.stop(t + 0.32);
      noise.start(t, 0, 0.4);
    } catch {
      // Ignored
    }
  }

  public playLegendaryKill(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Regal ascending celestial chord (C6 - E6 - G6 - B6)
      const notes = [1046.5, 1318.5, 1567.98, 1975.53];
      notes.forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(gain);
        gain.connect(this.getBus("sfx")!);
        osc.start(start);
        osc.stop(start + 0.58);
      });
    } catch {
      // Ignored
    }
  }

  public playLegendaryTransform(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1480, t + 0.16);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.getBus("weapon")!);
      osc.start(t);
      osc.stop(t + 0.24);
    } catch {
      // Ignored
    }
  }

  public playLegendaryRifle(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // 1. Punchy molten low-end thump
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(195, t);
      sub.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      subGain.gain.setValueAtTime(0.32, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      sub.connect(subGain);
      subGain.connect(this.getBus("weapon")!);

      // 2. Metallic volcanic dragon sawtooth crack
      const crack = this.ctx.createOscillator();
      const crackGain = this.ctx.createGain();
      crack.type = 'sawtooth';
      crack.frequency.setValueAtTime(640, t);
      crack.frequency.exponentialRampToValueAtTime(185, t + 0.085);
      crackGain.gain.setValueAtTime(0.14, t);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      crack.connect(crackGain);
      crackGain.connect(this.getBus("weapon")!);

      // 3. Fiery roaring flame hiss
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1550, t);
      filter.frequency.exponentialRampToValueAtTime(520, t + 0.14);
      filter.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.24, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.getBus("weapon")!);

      sub.start(t);
      sub.stop(t + 0.14);
      crack.start(t);
      crack.stop(t + 0.095);
      noise.start(t, 0, 0.16);
    } catch {
      // Ignored
    }
  }

  public playLegendaryRifleKill(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // Deep volcanic eruption bass hit
      const boom = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      boom.type = 'sawtooth';
      boom.frequency.setValueAtTime(150, t);
      boom.frequency.exponentialRampToValueAtTime(38, t + 0.34);
      bGain.gain.setValueAtTime(0.26, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      boom.connect(lp);
      lp.connect(bGain);
      bGain.connect(this.getBus("sfx")!);
      boom.start(t);
      boom.stop(t + 0.4);

      // Fiery power fifth chord (D5 - A5 - D6 - F#6)
      const notes = [587.33, 880.0, 1174.66, 1479.98];
      notes.forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.045;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.44);
        osc.connect(gain);
        gain.connect(this.getBus("sfx")!);
        osc.start(start);
        osc.stop(start + 0.46);
      });
    } catch {
      // Ignored
    }
  }

  // === LOBBY SHOWCASE THEMED MUSIC & SFX ===

  /** Celestial Sovereign AWP: Ethereal ascending royal harp/pad arpeggio */
  public playAwpShowcaseLift(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]; // C5 E5 G5 B5 D6 G6
      notes.forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.14;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.095, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.95);
        osc.connect(gain);
        gain.connect(this.getBus("music")!);
        osc.start(start);
        osc.stop(start + 1.0);
      });

      // Soft cosmic shimmer pad
      const pad = this.ctx.createOscillator();
      const padGain = this.ctx.createGain();
      pad.type = 'triangle';
      pad.frequency.setValueAtTime(261.63, t);
      padGain.gain.setValueAtTime(0.001, t);
      padGain.gain.linearRampToValueAtTime(0.06, t + 0.35);
      padGain.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      pad.connect(lp);
      lp.connect(padGain);
      padGain.connect(this.getBus("music")!);
      pad.start(t);
      pad.stop(t + 2.25);
    } catch {
      // Ignored
    }
  }

  /** Celestial Sovereign AWP: Rising crystalline railgun overcharge harmonic */
  public playAwpShowcaseCharge(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(1046.5, t + 1.15);
      osc2.frequency.setValueAtTime(440, t);
      osc2.frequency.exponentialRampToValueAtTime(1568, t + 1.15);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.85);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.getBus("music")!);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 1.3);
      osc2.stop(t + 1.3);
    } catch {
      // Ignored
    }
  }

  /** Celestial Sovereign AWP: Balanced Lobby railgun beam + golden bell echo */
  public playAwpShowcaseShot(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Deep punchy drop
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(180, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.55);
      subGain.gain.setValueAtTime(0.28, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      sub.connect(subGain);
      subGain.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.62);

      // Regal crystal bell chord (G5 - B5 - D6 - G6)
      [783.99, 987.77, 1174.66, 1567.98].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + i * 0.03);
        gain.gain.setValueAtTime(0.09, t + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
        osc.connect(gain);
        gain.connect(this.getBus("weapon")!);
        osc.start(t + i * 0.03);
        osc.stop(t + 1.0);
      });
    } catch {
      // Ignored
    }
  }

  /** Inferno Wyrm Rifle: Aggressive volcanic brass power chord & flame ignition */
  public playRifleShowcaseIgnite(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // D-minor power chord bass riff (D3 - A3 - D4)
      const freqs = [146.83, 220.0, 293.66];
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.exponentialRampToValueAtTime(1400, t + 0.25);
      lp.frequency.exponentialRampToValueAtTime(380, t + 1.0);
      const chordGain = this.ctx.createGain();
      chordGain.gain.setValueAtTime(0.001, t);
      chordGain.gain.linearRampToValueAtTime(0.085, t + 0.08);
      chordGain.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
      lp.connect(chordGain);
      chordGain.connect(this.getBus("music")!);

      freqs.forEach((f) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t);
        osc.connect(lp);
        osc.start(t);
        osc.stop(t + 1.1);
      });

      // Fiery ignition whoosh
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(320, t);
      bp.frequency.exponentialRampToValueAtTime(1750, t + 0.35);
      bp.Q.value = 1.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.14, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.getBus("music")!);
      noise.start(t, 0, 0.48);
    } catch {
      // Ignored
    }
  }

  /** Inferno Wyrm Rifle: Driving war-drum beat & dragon swoop whoosh */
  public playRifleShowcaseSwoop(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // 4 punchy war-drum pulses matching figure-8 dragon swoop
      [0, 0.36, 0.72, 1.08].forEach((offset, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + offset;
        const drum = this.ctx.createOscillator();
        const dg = this.ctx.createGain();
        drum.type = 'triangle';
        drum.frequency.setValueAtTime(i % 2 === 0 ? 115 : 146.83, start);
        drum.frequency.exponentialRampToValueAtTime(42, start + 0.16);
        dg.gain.setValueAtTime(0.18, start);
        dg.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        drum.connect(dg);
        dg.connect(this.getBus("music")!);
        drum.start(start);
        drum.stop(start + 0.2);
      });

      // Sweeping dragon air slice
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 0.28);
      bp.frequency.exponentialRampToValueAtTime(520, t + 0.62);
      bp.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("music")!);
      noise.start(t, 0, 0.68);
    } catch {
      // Ignored
    }
  }

  /** Inferno Wyrm Rifle: Balanced Lobby burst shot */
  public playRifleShowcaseShot(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(175, t);
      sub.frequency.exponentialRampToValueAtTime(48, t + 0.09);
      sg.gain.setValueAtTime(0.18, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      sub.connect(sg);
      sg.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.11);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t);
      bp.frequency.exponentialRampToValueAtTime(480, t + 0.1);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.13, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.12);
    } catch {
      // Ignored
    }
  }

  // === STINGER · NEON VENOM LEGENDARY PISTOL AUDIO ===

  /** In-game suppressed cyber-plasma shot with viper fang hiss */
  public playLegendaryPistol(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // Crisp silenced plasma laser snap
      const zap = this.ctx.createOscillator();
      const zapGain = this.ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(1420, t);
      zap.frequency.exponentialRampToValueAtTime(210, t + 0.085);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1950, t);
      bp.Q.value = 2.4;
      zapGain.gain.setValueAtTime(0.24, t);
      zapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      zap.connect(bp);
      bp.connect(zapGain);
      zapGain.connect(this.getBus("weapon")!);
      zap.start(t);
      zap.stop(t + 0.1);

      // Tight suppressed sub punch
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(260, t);
      sub.frequency.exponentialRampToValueAtTime(68, t + 0.08);
      sg.gain.setValueAtTime(0.26, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      sub.connect(sg);
      sg.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.09);

      // Toxic viper hiss air puff
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.085);
    } catch {
      // Ignored
    }
  }

  /** In-game toxic bio-synth kill chime (F# minor cyber sting) */
  public playLegendaryPistolKill(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Cyber F#m7 sting: F#5 - A5 - C#6 - E6
      [739.99, 880.0, 1108.73, 1318.51].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.036;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'square' : 'triangle';
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2800, start);
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.11, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.getBus("sfx")!);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    } catch {
      // Ignored
    }
  }

  /** Neon Venom Pistol Lobby: Slick metallic slide rack & cyberpunk bass drop */
  public playPistolShowcaseDraw(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // F#-Phrygian synthwave bass pulse (F#2 -> G2 -> F#2)
      const bassNotes = [92.5, 98.0, 138.59];
      bassNotes.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + idx * 0.14;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, st);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(980, st);
        lp.frequency.exponentialRampToValueAtTime(220, st + 0.24);
        g.gain.setValueAtTime(0.095, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.getBus("music")!);
        osc.start(st);
        osc.stop(st + 0.28);
      });

      // Crisp metallic double slide-rack click
      [0.02, 0.09].forEach((offset, i) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + offset;
        const n = this.ctx.createBufferSource();
        n.buffer = this.getNoiseBuffer();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(i === 0 ? 3400 : 4600, st);
        bp.Q.value = 4.2;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.14, st);
        ng.gain.exponentialRampToValueAtTime(0.001, st + 0.045);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(this.getBus("music")!);
        n.start(st, 0, 0.05);
      });
    } catch {
      // Ignored
    }
  }

  /** Neon Venom Pistol Lobby: Slick gun-twirl synth arpeggio & viper air whip */
  public playPistolShowcaseFlip(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Fast cyberpunk neon arpeggio (F#5 - A5 - C#6 - G5 - F#6)
      [739.99, 880, 1108.73, 783.99, 1479.98].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + i * 0.09;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.085, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
        osc.connect(g);
        g.connect(this.getBus("music")!);
        osc.start(st);
        osc.stop(st + 0.18);
      });

      // Whipping blade slice
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, t);
      bp.frequency.exponentialRampToValueAtTime(5200, t + 0.18);
      bp.frequency.exponentialRampToValueAtTime(1400, t + 0.36);
      bp.Q.value = 2.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("music")!);
      noise.start(t, 0, 0.4);
    } catch {
      // Ignored
    }
  }

  /** Neon Venom Pistol Lobby: Snappy silenced plasma triple-tap shot */
  public playPistolShowcaseShot(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const zap = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(1280, t);
      zap.frequency.exponentialRampToValueAtTime(190, t + 0.08);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, t);
      bp.Q.value = 2.2;
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      zap.connect(bp);
      bp.connect(g);
      g.connect(this.getBus("weapon")!);
      zap.start(t);
      zap.stop(t + 0.095);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3400, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.075);
    } catch {
      // Ignored
    }
  }

  // === SCATTER-9 · FROSTBORNE LEVIATHAN LEGENDARY SHOTGUN AUDIO ===

  /** In-game booming sub-zero cryo shotgun blast + diamond ice shatter + heavy pump rack */
  public playLegendaryShotgun(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // 1. Massive seismic frost-cannon sub-bass thump
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(145, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.34);
      sg.gain.setValueAtTime(0.46, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      sub.connect(sg);
      sg.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.4);

      // 2. Crisp shattering diamond-ice burst (bandpass noise + high crystal sparkle)
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2900, t);
      bp.frequency.exponentialRampToValueAtTime(620, t + 0.28);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.32);

      // 3. Glacial high crystal shimmer ping
      const crystal = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      crystal.type = 'triangle';
      crystal.frequency.setValueAtTime(2349.32, t + 0.015); // D7
      crystal.frequency.exponentialRampToValueAtTime(1174.66, t + 0.19);
      cg.gain.setValueAtTime(0.11, t + 0.015);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
      crystal.connect(cg);
      cg.connect(this.getBus("weapon")!);
      crystal.start(t + 0.015);
      crystal.stop(t + 0.23);

      // 4. Delayed heavy mechanical cryo-pump rack clack
      [0.24, 0.34].forEach((offset, i) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + offset;
        const pNoise = this.ctx.createBufferSource();
        pNoise.buffer = this.getNoiseBuffer();
        const pBp = this.ctx.createBiquadFilter();
        pBp.type = 'bandpass';
        pBp.frequency.setValueAtTime(i === 0 ? 1850 : 2650, st);
        pBp.Q.value = 3.2;
        const pGain = this.ctx.createGain();
        pGain.gain.setValueAtTime(0.15, st);
        pGain.gain.exponentialRampToValueAtTime(0.001, st + 0.065);
        pNoise.connect(pBp);
        pBp.connect(pGain);
        pGain.connect(this.getBus("weapon")!);
        pNoise.start(st, 0, 0.075);
      });
    } catch {
      // Ignored
    }
  }

  /** In-game Frostborne ice-shatter kill chime (E minor glacial bell chord) */
  public playLegendaryShotgunKill(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Glacial E-minor crystal bell cascade: E6 - G6 - B6 - D7
      [1318.51, 1567.98, 1975.53, 2349.32].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + i * 0.042;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.16, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.48);
        osc.connect(g);
        g.connect(this.getBus("sfx")!);
        osc.start(st);
        osc.stop(st + 0.5);
      });

      // Frost glass burst texture
      const n = this.ctx.createBufferSource();
      n.buffer = this.getNoiseBuffer();
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3800, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.getBus("sfx")!);
      n.start(t, 0, 0.24);
    } catch {
      // Ignored
    }
  }

  /** Frostborne Leviathan Lobby: Heavy Juggernaut Titan slam + deep pump rack */
  public playShotgunShowcasePump(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Deep Nordic sub-bass power drop (E2 -> B1)
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(110, t);
      sub.frequency.exponentialRampToValueAtTime(41.2, t + 0.34);
      sg.gain.setValueAtTime(0.24, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      sub.connect(sg);
      sg.connect(this.getBus("music")!);
      sub.start(t);
      sub.stop(t + 0.4);

      // Heavy two-stage steel pump rack
      [0.04, 0.14].forEach((offset, i) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + offset;
        const n = this.ctx.createBufferSource();
        n.buffer = this.getNoiseBuffer();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(i === 0 ? 1650 : 2450, st);
        bp.Q.value = 3.0;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.16, st);
        ng.gain.exponentialRampToValueAtTime(0.001, st + 0.07);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(this.getBus("music")!);
        n.start(st, 0, 0.08);
      });
    } catch {
      // Ignored
    }
  }

  /** Frostborne Leviathan Lobby: Sweeping blizzard wind & orchestral glacial bell chord */
  public playShotgunShowcaseSpin(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Glacial Dorian orchestral chime (E4 - B4 - F#5 - G5 - B5)
      [329.63, 493.88, 739.99, 783.99, 987.77].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + i * 0.12;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.085, st + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.85);
        osc.connect(g);
        g.connect(this.getBus("music")!);
        osc.start(st);
        osc.stop(st + 0.9);
      });

      // Sweeping blizzard gale whoosh
      const n = this.ctx.createBufferSource();
      n.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480, t);
      bp.frequency.exponentialRampToValueAtTime(2100, t + 0.42);
      bp.frequency.exponentialRampToValueAtTime(620, t + 0.95);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.13, t + 0.25);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("music")!);
      n.start(t, 0, 1.05);
    } catch {
      // Ignored
    }
  }

  /** Frostborne Leviathan Lobby: Booming frost-nova double blast */
  public playShotgunShowcaseShot(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(140, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.24);
      sg.gain.setValueAtTime(0.28, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      sub.connect(sg);
      sg.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.28);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, t);
      bp.frequency.exponentialRampToValueAtTime(520, t + 0.22);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.2, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.25);

      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(1975.53, t);
      chime.frequency.exponentialRampToValueAtTime(987.77, t + 0.16);
      cg.gain.setValueAtTime(0.075, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      chime.connect(cg);
      cg.connect(this.getBus("weapon")!);
      chime.start(t);
      chime.stop(t + 0.19);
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
      gain.connect(this.getBus("weapon")!);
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
      gain.connect(this.getBus("sfx")!);

      noiseSource.start(t, 0, 0.6);
    } catch {
      // Ignored
    }
  }

  /**
   * NOVA-X · SINGULARITY ENGINE In-Game Launch:
   * Sub-bass gravity reactor drop + ascending hyper-plasma warp sweep + cannon lock thump
   */
  public playLegendaryRocketLaunch(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // Sub-bass gravity cannon punch
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.36);
      sg.gain.setValueAtTime(0.5, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      sub.connect(sg);
      sg.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.4);

      // Ascending cosmic warp thruster sweep
      const warp = this.ctx.createOscillator();
      const wf = this.ctx.createBiquadFilter();
      const wg = this.ctx.createGain();
      warp.type = 'sawtooth';
      warp.frequency.setValueAtTime(140, t);
      warp.frequency.exponentialRampToValueAtTime(620, t + 0.32);
      wf.type = 'bandpass';
      wf.frequency.setValueAtTime(520, t);
      wf.frequency.exponentialRampToValueAtTime(2200, t + 0.32);
      wf.Q.value = 2.4;
      wg.gain.setValueAtTime(0.24, t);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      warp.connect(wf);
      wf.connect(wg);
      wg.connect(this.getBus("weapon")!);
      warp.start(t);
      warp.stop(t + 0.36);

      // Filtered plasma exhaust whoosh
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, t);
      bp.frequency.exponentialRampToValueAtTime(360, t + 0.32);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.36);
    } catch {
      // Ignored
    }
  }

  /**
   * NOVA-X · SINGULARITY ENGINE In-Game Explosion:
   * Black-hole bass implosion -> earth-shaking supernova sub-boom + cosmic sweep
   */
  public playLegendaryRocketExplosion(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135, t);
      sub.frequency.exponentialRampToValueAtTime(22, t + 0.82);
      sg.gain.setValueAtTime(0.82, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      sub.connect(sg);
      sg.connect(this.getBus("sfx")!);
      sub.start(t);
      sub.stop(t + 0.88);

      const cosmicSweep = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      cosmicSweep.type = 'triangle';
      cosmicSweep.frequency.setValueAtTime(880, t);
      cosmicSweep.frequency.exponentialRampToValueAtTime(68, t + 0.52);
      cg.gain.setValueAtTime(0.26, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      cosmicSweep.connect(cg);
      cg.connect(this.getBus("sfx")!);
      cosmicSweep.start(t);
      cosmicSweep.stop(t + 0.56);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1650, t);
      lp.frequency.exponentialRampToValueAtTime(60, t + 0.85);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.68, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(this.getBus("sfx")!);
      noise.start(t, 0, 0.86);
    } catch {
      // Ignored
    }
  }

  /**
   * NOVA-X · SINGULARITY ENGINE Kill Signature:
   * Cosmic C# minor-9th quasar synthesizer chord + sub-bass singularity wave
   */
  public playLegendaryRocketKill(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // C#5, E5, G#5, D#6, E6
      const freqs = [554.37, 659.25, 830.61, 1244.51, 1318.51];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + idx * 0.05;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, start);
        osc.frequency.exponentialRampToValueAtTime(f * 1.02, start + 0.38);
        gain.gain.setValueAtTime(0.16, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(gain);
        gain.connect(this.getBus("sfx")!);
        osc.start(start);
        osc.stop(start + 0.44);
      });

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.34);
      sg.gain.setValueAtTime(0.32, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      sub.connect(sg);
      sg.connect(this.getBus("sfx")!);
      sub.start(t);
      sub.stop(t + 0.38);
    } catch {
      // Ignored
    }
  }

  /** Singularity Engine Lobby: Heavy hydraulic shoulder-dock thud + gravity reactor hum */
  public playRocketShowcaseLock(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(125, t);
      thud.frequency.exponentialRampToValueAtTime(38, t + 0.24);
      tg.gain.setValueAtTime(0.24, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      thud.connect(tg);
      tg.connect(this.getBus("music")!);
      thud.start(t);
      thud.stop(t + 0.28);

      // Deep C#3 cosmic reactor chord (C#3 + G#3 + E4)
      [138.59, 207.65, 329.63].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.07, t + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(g);
        g.connect(this.getBus("music")!);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    } catch {
      // Ignored
    }
  }

  /** Singularity Engine Lobby: Sweeping cosmic phaser pad & orbital thruster chord */
  public playRocketShowcaseOrbit(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      // Ascending C# cosmic minor pad: C#4 -> G#4 -> E5
      [277.18, 415.3, 659.25].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const s = t + idx * 0.14;
        const osc = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 0.94, s);
        osc.frequency.exponentialRampToValueAtTime(freq, s + 0.42);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(420, s);
        f.frequency.exponentialRampToValueAtTime(1600, s + 0.45);
        f.frequency.exponentialRampToValueAtTime(500, s + 1.0);
        g.gain.setValueAtTime(0.001, s);
        g.gain.linearRampToValueAtTime(0.085, s + 0.18);
        g.gain.exponentialRampToValueAtTime(0.001, s + 1.05);
        osc.connect(f);
        f.connect(g);
        g.connect(this.getBus("music")!);
        osc.start(s);
        osc.stop(s + 1.08);
      });

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, t);
      bp.frequency.exponentialRampToValueAtTime(1400, t + 0.65);
      bp.frequency.exponentialRampToValueAtTime(340, t + 1.25);
      bp.Q.value = 1.9;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.11, t + 0.35);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.getBus("music")!);
      noise.start(t, 0, 1.32);
    } catch {
      // Ignored
    }
  }

  /** Singularity Engine Lobby: Intense rising black-hole gravity compression whine */
  public playRocketShowcaseCharge(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const turbine = this.ctx.createOscillator();
      const tf = this.ctx.createBiquadFilter();
      const tg = this.ctx.createGain();
      turbine.type = 'sawtooth';
      turbine.frequency.setValueAtTime(110, t);
      turbine.frequency.exponentialRampToValueAtTime(660, t + 0.85);
      tf.type = 'bandpass';
      tf.frequency.setValueAtTime(350, t);
      tf.frequency.exponentialRampToValueAtTime(2400, t + 0.85);
      tf.Q.value = 3.2;
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.linearRampToValueAtTime(0.14, t + 0.55);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
      turbine.connect(tf);
      tf.connect(tg);
      tg.connect(this.getBus("music")!);
      turbine.start(t);
      turbine.stop(t + 0.95);
    } catch {
      // Ignored
    }
  }

  /** Singularity Engine Lobby: Colossal Singularity Cannon mega-blast + cosmic chime echo */
  public playRocketShowcaseBlast(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(145, t);
      sub.frequency.exponentialRampToValueAtTime(28, t + 0.48);
      sg.gain.setValueAtTime(0.36, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      sub.connect(sg);
      sg.connect(this.getBus("weapon")!);
      sub.start(t);
      sub.stop(t + 0.52);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1900, t);
      lp.frequency.exponentialRampToValueAtTime(110, t + 0.45);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(this.getBus("weapon")!);
      noise.start(t, 0, 0.48);

      // Cosmic harmonic chime echo (C#6 -> G#5)
      [1108.73, 830.61].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const s = t + i * 0.08;
        const osc = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, s);
        og.gain.setValueAtTime(0.08, s);
        og.gain.exponentialRampToValueAtTime(0.001, s + 0.32);
        osc.connect(og);
        og.connect(this.getBus("weapon")!);
        osc.start(s);
        osc.stop(s + 0.34);
      });
    } catch {
      // Ignored
    }
  }

  public playCarExplosion(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;

      // Deep booming concussive bass shockwave
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(140, t);
      sub.frequency.exponentialRampToValueAtTime(24, t + 0.95);
      subGain.gain.setValueAtTime(0.85, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
      sub.connect(subGain);
      subGain.connect(this.getBus("sfx")!);

      // Fiery roaring low-pass blast noise
      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = this.getNoiseBuffer();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t);
      filter.frequency.exponentialRampToValueAtTime(65, t + 1.1);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.82, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      noiseSource.connect(filter);
      filter.connect(gain);
      gain.connect(this.getBus("sfx")!);

      // Metallic crunch burst
      const crunch = this.ctx.createOscillator();
      const crunchGain = this.ctx.createGain();
      crunch.type = 'sawtooth';
      crunch.frequency.setValueAtTime(420, t);
      crunch.frequency.exponentialRampToValueAtTime(52, t + 0.45);
      crunchGain.gain.setValueAtTime(0.32, t);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      crunch.connect(crunchGain);
      crunchGain.connect(this.getBus("sfx")!);

      sub.start(t);
      sub.stop(t + 1.02);
      crunch.start(t);
      crunch.stop(t + 0.5);
      noiseSource.start(t, 0, 1.0);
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
      gain.connect(this.getBus("sfx")!);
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
      gain.connect(this.getBus("sfx")!);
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
      gain.connect(this.getBus("sfx")!);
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
        gain.connect(this.getBus("weapon")!);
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
      gain.connect(this.getBus("sfx")!);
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
      gain.connect(this.getBus("sfx")!);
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
      gain.connect(this.getBus("sfx")!);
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
        gain.connect(this.getBus("sfx")!);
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
        gain.connect(this.getBus("sfx")!);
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
      gain.connect(this.getBus("sfx")!);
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
        gain.connect(this.getBus("sfx")!);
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
        gain.connect(this.getBus("sfx")!);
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
        gain.connect(this.getBus("sfx")!);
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
      gain.connect(this.getBus("sfx")!);
      osc.start(t);
      osc.stop(t + 0.22);
    } catch {
      // Ignored
    }
  }

  public playUiClick(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.045);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(gain);
      gain.connect(this.getBus("ui")!);
      osc.start(t);
      osc.stop(t + 0.055);
    } catch {
      // Ignored
    }
  }

  public playShopBuy(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [659.25, 880, 1174.66, 1567.98].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(this.getBus("ui")!);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {
      // Ignored
    }
  }

  public playShopEquip(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [440, 660].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.045;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.16, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
        osc.connect(gain);
        gain.connect(this.getBus("ui")!);
        osc.start(start);
        osc.stop(start + 0.16);
      });
    } catch {
      // Ignored
    }
  }

  public playShopError(): void {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [190, 145].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const start = t + i * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(600, start);
        gain.gain.setValueAtTime(0.14, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.getBus("ui")!);
        osc.start(start);
        osc.stop(start + 0.14);
      });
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
