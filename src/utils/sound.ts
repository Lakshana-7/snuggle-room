// Cozy procedural lo-fi music, soft rain/vinyl ambience, and tactile UI sounds using Web Audio API.
// Zero external audio files required; off by default until toggled by the user.

const LOFI_CHORDS: number[][] = [
  // Fmaj9
  [174.61, 220.0, 261.63, 329.63, 392.0],
  // Dm9
  [146.83, 220.0, 261.63, 329.63, 349.23],
  // Bbmaj7
  [116.54, 174.61, 220.0, 293.66, 349.23],
  // C6/9
  [130.81, 196.0, 220.0, 293.66, 329.63],
];

// Gentle F major pentatonic melody notes (octaves 4 & 5)
const MELODY_POOL = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 440.0];

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private musicMaster: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private musicTimer: number | null = null;

  private chordIndex = 0;
  private stepIndex = 0;

  public sfxEnabled = false;
  public musicPlaying = false;
  public rainEnabled = true;
  public volume = 0.55;

  private getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureMusicBus(ctx: AudioContext): GainNode {
    if (this.musicMaster) return this.musicMaster;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1150, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.6, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.volume * 0.45, ctx.currentTime);

    lowpass.connect(master);
    master.connect(ctx.destination);

    // Store lowpass on master via property or connect directly to lowpass:
    // Let's return a pre-filter bus so callers connect to lowpass.
    const preBus = ctx.createGain();
    preBus.gain.setValueAtTime(1, ctx.currentTime);
    preBus.connect(lowpass);

    this.musicMaster = master;
    this.preBus = preBus;
    return preBus;
  }

  private preBus: GainNode | null = null;

  public setVolume(next: number) {
    this.volume = Math.max(0, Math.min(1, next));
    if (this.ctx && this.musicMaster) {
      this.musicMaster.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.08);
    }
  }

  public startMusic() {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    if (this.musicPlaying) return;

    this.ensureMusicBus(ctx);
    this.musicPlaying = true;
    this.sfxEnabled = true;

    if (this.rainEnabled) {
      this.startRainAmbience();
    }

    // Play immediately, then tick every 440ms (~68 BPM eighth-notes)
    this.scheduleMusicStep();
    this.musicTimer = window.setInterval(() => {
      this.scheduleMusicStep();
    }, 440);
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopRainAmbience();
  }

  public toggleMusic(): boolean {
    if (this.musicPlaying) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
    return this.musicPlaying;
  }

  public setRainEnabled(enabled: boolean) {
    this.rainEnabled = enabled;
    if (!this.musicPlaying) return;
    if (enabled) {
      this.startRainAmbience();
    } else {
      this.stopRainAmbience();
    }
  }

  private startRainAmbience() {
    const ctx = this.ctx;
    if (!ctx || !this.preBus || this.rainSource) return;

    // Create 3 seconds of warm brown/pink noise for soft rain & cozy room hiss
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, ctx.currentTime);
    filter.Q.setValueAtTime(0.45, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 1.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.preBus);
    src.start();

    this.rainSource = src;
    this.rainGain = gain;
  }

  private stopRainAmbience() {
    if (this.rainGain && this.ctx) {
      try {
        this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      } catch {
        // ignore
      }
    }
    if (this.rainSource) {
      const src = this.rainSource;
      this.rainSource = null;
      window.setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }, 300);
    }
    this.rainGain = null;
  }

  private scheduleMusicStep() {
    const ctx = this.ctx;
    const bus = this.preBus;
    if (!ctx || !bus || !this.musicPlaying) return;

    const now = ctx.currentTime;
    const stepInBar = this.stepIndex % 8;

    // On downbeat of each 8-step bar, strum a warm Rhodes-style lo-fi chord
    if (stepInBar === 0) {
      const chord = LOFI_CHORDS[this.chordIndex % LOFI_CHORDS.length];
      chord.forEach((freq, idx) => {
        this.playRhodesNote(ctx, bus, freq, now + idx * 0.045, 3.2, idx === 0 ? 0.11 : 0.075);
      });
      this.chordIndex = (this.chordIndex + 1) % LOFI_CHORDS.length;
    }

    // Gentle felt-piano / music-box droplet melody on sparse steps
    const melodyPattern = [0, 3, 5, 6];
    if (melodyPattern.includes(stepInBar) && Math.random() > 0.25) {
      const note = MELODY_POOL[Math.floor(Math.random() * MELODY_POOL.length)];
      const swingDelay = stepInBar % 2 === 1 ? 0.03 : 0;
      this.playMusicBoxNote(ctx, bus, note, now + swingDelay, 1.35, 0.045);
    }

    this.stepIndex = (this.stepIndex + 1) % 64;
  }

  private playRhodesNote(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.002, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.25, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(gain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(gain);
    gain.connect(bus);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  private playMusicBoxNote(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  // --- Tactile Cozy SFX ---

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.055,
    endFreq?: number
  ) {
    if (!this.sfxEnabled) return;
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak * Math.max(0.25, this.volume), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click() {
    this.playTone(520, 0.055, 'triangle', 0.05, 380);
  }

  public place() {
    this.playTone(340, 0.09, 'sine', 0.07, 460);
  }

  public rotate() {
    this.playTone(440, 0.07, 'triangle', 0.05, 580);
  }

  public remove() {
    this.playTone(300, 0.09, 'sine', 0.05, 190);
  }

  public check() {
    this.playTone(523.25, 0.08, 'sine', 0.06, 659.25);
    setTimeout(() => this.playTone(659.25, 0.12, 'sine', 0.06, 783.99), 65);
  }

  public seal() {
    this.playTone(392.0, 0.12, 'sine', 0.06, 523.25);
    setTimeout(() => this.playTone(587.33, 0.18, 'sine', 0.06, 659.25), 95);
  }

  public meow() {
    if (!this.sfxEnabled) return;
    this.playTone(620, 0.11, 'sine', 0.05, 760);
    setTimeout(() => this.playTone(720, 0.14, 'sine', 0.045, 520), 90);
  }
}

export const soundEngine = new CozySoundEngine();
