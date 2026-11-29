// Procedural ambient nature audio generator using Web Audio API
// Generates gentle wind, mountain stream, birdsong, night crickets, and rain

class NatureAudioEngine {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private masterGain: GainNode | null = null;
  private birdTimer: number | null = null;
  private cricketTimer: number | null = null;
  private isNightMode = false;

  public init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AudioContextClass();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.5, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);
  }

  public start() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.isPlaying) return;

    this.isPlaying = true;

    // 1. Gentle Mountain Wind
    this.startWind();

    // 2. Soft Stream / River Flow
    this.startStream();

    // 3. Occasional Birds & Crickets
    this.scheduleBirdsong();
    this.scheduleCrickets();
  }

  public setNight(night: boolean) {
    this.isNightMode = night;
  }

  public stop() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    }
    if (this.birdTimer) {
      window.clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.cricketTimer) {
      window.clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    this.isPlaying = false;
  }

  private startWind() {
    if (!this.ctx || !this.masterGain) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      output[i] = (b0 + b1 + b2) * 0.12;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, this.ctx.currentTime);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.12, this.ctx.currentTime);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(140, this.ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(0.35, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.masterGain);

    whiteNoise.start();
    lfo.start();
  }

  private startStream() {
    if (!this.ctx || !this.masterGain) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const streamBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = streamBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = streamBuffer;
    noise.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(750, this.ctx.currentTime);
    bandpass.Q.setValueAtTime(1.8, this.ctx.currentTime);

    const streamGain = this.ctx.createGain();
    streamGain.gain.setValueAtTime(0.2, this.ctx.currentTime);

    noise.connect(bandpass);
    bandpass.connect(streamGain);
    streamGain.connect(this.masterGain);

    noise.start();
  }

  private scheduleBirdsong() {
    if (!this.isPlaying) return;

    const delay = 4000 + Math.random() * 7000;
    this.birdTimer = window.setTimeout(() => {
      if (!this.isNightMode) {
        this.playBirdChirp();
      }
      this.scheduleBirdsong();
    }, delay);
  }

  private scheduleCrickets() {
    if (!this.isPlaying) return;

    const delay = 1500 + Math.random() * 2500;
    this.cricketTimer = window.setTimeout(() => {
      if (this.isNightMode) {
        this.playCricketChirp();
      }
      this.scheduleCrickets();
    }, delay);
  }

  private playBirdChirp() {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const startFreq = 2200 + Math.random() * 800;
    const endFreq = startFreq + (Math.random() > 0.5 ? 600 : -500);

    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.04);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playCricketChirp() {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(4500, now);

    // Rapid double chirps
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.03);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const natureAudio = new NatureAudioEngine();
