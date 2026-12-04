interface NoteStep {
  freq: number;
  bass: number;
  bell: boolean;
}

// Mélodie festive originale entraînante (mode majeur hivernal, en Do majeur)
const MELODY_PATTERN: readonly NoteStep[] = [
  { freq: 523.25, bass: 130.81, bell: true },  // C5
  { freq: 659.25, bass: 0, bell: false },      // E5
  { freq: 783.99, bass: 196.0, bell: true },   // G5
  { freq: 659.25, bass: 0, bell: false },      // E5
  { freq: 880.0, bass: 174.61, bell: true },   // A5
  { freq: 783.99, bass: 0, bell: false },      // G5
  { freq: 659.25, bass: 130.81, bell: true },  // E5
  { freq: 587.33, bass: 0, bell: false },      // D5
  { freq: 659.25, bass: 164.81, bell: true },  // E5
  { freq: 587.33, bass: 0, bell: false },      // D5
  { freq: 523.25, bass: 196.0, bell: true },   // C5
  { freq: 587.33, bass: 0, bell: false },      // D5
  { freq: 659.25, bass: 130.81, bell: true },  // E5
  { freq: 783.99, bass: 0, bell: false },      // G5
  { freq: 1046.5, bass: 196.0, bell: true },   // C6
  { freq: 783.99, bass: 0, bell: false },      // G5
];

export class ChristmasAudioEngine {
  private ctx: AudioContext | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private musicPlaying = false;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private speedMultiplier = 1;
  private schedulerId: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (this.musicEnabled && !this.musicPlaying) {
      this.startMusic();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.unlock();
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (enabled) {
      this.ensureContext();
    }
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = Math.max(0.8, Math.min(2.4, mult));
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.musicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicPlaying = true;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.schedulerId = window.setInterval(() => this.scheduleMusic(), 60);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  public playJoin(): void {
    if (!this.sfxEnabled) return;
    this.playTone(587.33, 0.08, 'triangle', 0.12, 0);
    this.playTone(880.0, 0.12, 'triangle', 0.12, 0.07);
  }

  public playReady(): void {
    if (!this.sfxEnabled) return;
    this.playTone(523.25, 0.08, 'sine', 0.12, 0);
    this.playTone(659.25, 0.08, 'sine', 0.12, 0.06);
    this.playTone(783.99, 0.14, 'sine', 0.13, 0.12);
  }

  public playCountdownTick(step: number): void {
    if (!this.sfxEnabled) return;
    const freq = step === 1 ? 660 : 520;
    this.playTone(freq, 0.14, 'triangle', 0.18, 0);
  }

  public playGo(): void {
    if (!this.sfxEnabled) return;
    this.playTone(523.25, 0.1, 'triangle', 0.18, 0);
    this.playTone(659.25, 0.1, 'triangle', 0.18, 0.08);
    this.playTone(783.99, 0.12, 'triangle', 0.18, 0.16);
    this.playTone(1046.5, 0.28, 'triangle', 0.2, 0.24);
  }

  public playReverseAlert(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.18);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.36);
    osc.frequency.exponentialRampToValueAtTime(960, t + 0.55);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playHit(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.2);

    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playEliminate(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.45);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  public playVictory(): void {
    if (!this.sfxEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.55 : 0.14, 'triangle', 0.19, delays[idx]);
    });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private scheduleMusic(): void {
    if (!this.musicPlaying || !this.musicEnabled || !this.ctx) return;
    if (this.ctx.state !== 'running') return;

    const stepDur = 0.21 / Math.min(1.45, 0.9 + (this.speedMultiplier - 1) * 0.25);
    while (this.nextNoteTime < this.ctx.currentTime + 0.22) {
      const step = MELODY_PATTERN[this.stepIndex % MELODY_PATTERN.length];
      this.playChimeAt(step.freq, this.nextNoteTime, stepDur * 0.95);
      if (step.bass > 0) {
        this.playBassAt(step.bass, this.nextNoteTime, stepDur * 1.4);
      }
      if (step.bell) {
        this.playSleighBellAt(this.nextNoteTime);
      }
      this.nextNoteTime += stepDur;
      this.stepIndex += 1;
    }
  }

  private playChimeAt(freq: number, time: number, duration: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.065, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playBassAt(freq: number, time: number, duration: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.055, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playSleighBellAt(time: number): void {
    if (!this.ctx) return;
    if (!this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.06);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.018));
      }
      this.noiseBuffer = buf;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(6400, time);
    filter.Q.setValueAtTime(4.5, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.045, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(time);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delaySec: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }
}
