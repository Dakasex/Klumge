/**
 * AudioManager: Fully Procedural Web Audio API Sound Engine & Synthwave BGM.
 * Zero external audio assets required - 100% responsive, zero-latency, high performance.
 */

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.isInitialized = false;

    // Master Gain
    this.masterGain = null;
    this.engineGain = null;
    this.screechGain = null;
    this.nitroGain = null;
    this.bgmGain = null;

    // Procedural Audio Nodes
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;

    this.screechNoiseNode = null;
    this.screechFilter = null;

    this.nitroNoiseNode = null;
    this.nitroFilter = null;

    // BGM Sequencer
    this.bgmInterval = null;
    this.bgmStep = 0;
  }

  /**
   * Initializes the Web Audio Context upon user interaction (gesture requirement).
   */
  init() {
    if (this.isInitialized) return;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();

      // 1. Master Volume
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // 2. Engine Sound Synthesizer (Harmonic Dual Oscillator + Lowpass Filter)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setValueAtTime(400, this.ctx.currentTime);
      this.engineFilter.Q.setValueAtTime(3.0, this.ctx.currentTime);

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.setValueAtTime(65, this.ctx.currentTime);

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.setValueAtTime(130, this.ctx.currentTime);

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();

      // 3. Tire Screech / Drift Noise (Filtered White Noise)
      this.setupScreechSynth();

      // 4. Nitro Boost Purge & Whoosh Noise
      this.setupNitroSynth();

      // 5. BGM Channel
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(0.35, this.ctx.currentTime);
      this.bgmGain.connect(this.masterGain);

      this.isInitialized = true;
      this.startSynthwaveBGM();

      console.log('[AudioManager] Procedural Web Audio Engine initialized.');
    } catch (e) {
      console.warn('[AudioManager] Web Audio not supported or blocked:', e);
    }
  }

  setupScreechSynth() {
    if (!this.ctx) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    this.screechNoiseNode = this.ctx.createBufferSource();
    this.screechNoiseNode.buffer = noiseBuffer;
    this.screechNoiseNode.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.setValueAtTime(1400, this.ctx.currentTime);
    this.screechFilter.Q.setValueAtTime(4.5, this.ctx.currentTime);

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    this.screechNoiseNode.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    this.screechNoiseNode.start();
  }

  setupNitroSynth() {
    if (!this.ctx) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    this.nitroNoiseNode = this.ctx.createBufferSource();
    this.nitroNoiseNode.buffer = noiseBuffer;
    this.nitroNoiseNode.loop = true;

    this.nitroFilter = this.ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.setValueAtTime(2200, this.ctx.currentTime);
    this.nitroFilter.Q.setValueAtTime(2.0, this.ctx.currentTime);

    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    this.nitroNoiseNode.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    this.nitroNoiseNode.start();
  }

  /**
   * Continuous Audio State Update (Engine RPM, Drift Screech, Nitro Whoosh).
   */
  update(speedKmh, isAccelerating, isDrifting, isNitroActive) {
    if (!this.isInitialized || !this.ctx || this.isMuted) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const t = this.ctx.currentTime;
    const absSpeed = Math.abs(speedKmh);

    // 1. Engine RPM Modulation (Pitch: 60Hz at idle -> 340Hz at max speed)
    const baseFreq = 60 + Math.min(280, (absSpeed / 180) * 280);
    const throttleBonus = isAccelerating ? 25 : 0;
    const targetFreq = baseFreq + throttleBonus;

    this.engineOsc1.frequency.setTargetAtTime(targetFreq, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(targetFreq * 1.5, t, 0.08);

    const filterFreq = 350 + (absSpeed / 180) * 800 + (isAccelerating ? 300 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, t, 0.08);

    const targetEngineVol = 0.22 + (absSpeed / 180) * 0.25 + (isAccelerating ? 0.08 : 0);
    this.engineGain.gain.setTargetAtTime(targetEngineVol, t, 0.05);

    // 2. Tire Screech (Triggered when drifting or high lateral slip)
    if (isDrifting && absSpeed > 20) {
      const screechVol = Math.min(0.35, 0.15 + (absSpeed / 160) * 0.20);
      this.screechGain.gain.setTargetAtTime(screechVol, t, 0.04);
      this.screechFilter.frequency.setTargetAtTime(1200 + Math.random() * 400, t, 0.05);
    } else {
      this.screechGain.gain.setTargetAtTime(0.0, t, 0.08);
    }

    // 3. Nitro Boost Whoosh
    if (isNitroActive) {
      this.nitroGain.gain.setTargetAtTime(0.40, t, 0.05);
      this.nitroFilter.frequency.setTargetAtTime(2800 + Math.sin(t * 10) * 400, t, 0.05);
    } else {
      this.nitroGain.gain.setTargetAtTime(0.0, t, 0.12);
    }
  }

  /**
   * Plays a sharp metallic crash impact sound.
   */
  playCrashSound(intensity = 1.0) {
    if (!this.isInitialized || !this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120 * intensity, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.25);

    gain.gain.setValueAtTime(Math.min(0.6, 0.3 * intensity), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.32);
  }

  /**
   * Countdown Chime (low pitch for 3,2,1; high bright chime for GO!)
   */
  playCountdownBeep(isGo = false) {
    if (!this.isInitialized || !this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = isGo ? 'sawtooth' : 'sine';
    const freq = isGo ? 880 : 440;
    osc.frequency.setValueAtTime(freq, t);

    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1200, t + 0.35);
    }

    const duration = isGo ? 0.45 : 0.2;
    gain.gain.setValueAtTime(isGo ? 0.4 : 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  /**
   * Procedural High-Energy Synthwave Bassline & Arp Sequence
   */
  startSynthwaveBGM() {
    if (!this.ctx || this.bgmInterval) return;

    // Synthwave 16-step bassline in D minor (D2, F2, G2, A2, C3)
    const notes = [
      73.42, 73.42, 146.83, 73.42,
      87.31, 87.31, 174.61, 87.31,
      98.00, 98.00, 196.00, 98.00,
      110.00, 98.00, 87.31, 73.42
    ];

    const stepDuration = 0.14; // ~107 BPM

    this.bgmInterval = setInterval(() => {
      if (!this.isInitialized || !this.ctx || this.isMuted) return;

      const freq = notes[this.bgmStep % notes.length];
      this.bgmStep++;

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepDuration * 0.9);

      osc.connect(gain);
      gain.connect(this.bgmGain);

      osc.start(t);
      osc.stop(t + stepDuration);
    }, stepDuration * 1000);
  }

  /**
   * Toggles Sound Mute
   */
  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0 : 0.7, this.ctx.currentTime, 0.05);
    }
    return this.isMuted;
  }
}

export const audioManager = new AudioManager();
