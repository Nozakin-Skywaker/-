// Web Audio API Retro Sound Effects and Synthesized Stealth BGM

class SoundManager {
  private ctx: AudioContext | null = null;
  private bgmIntervalId: number | null = null;
  private isMuted: boolean = false;
  private masterVolume: number = 0.5;
  private isBgmPlaying: boolean = false;

  private currentTempo: number = 110; // BPM
  private bgmStep: number = 0;
  private bgmNotes: number[] = [
    164.81, // E3
    0,
    196.00, // G3
    220.00, // A3
    0,
    233.08, // A#3
    220.00, // A3
    196.00, // G3
    164.81, // E3
    0,
    146.83, // D3
    155.56, // D#3
    0,
    164.81, // E3
    0,
    0
  ];

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopBGM();
    } else {
      this.startBGM();
    }
    return this.isMuted;
  }

  isSoundMuted(): boolean {
    return this.isMuted;
  }

  isBgmActive(): boolean {
    return this.isBgmPlaying;
  }

  playSFX(type: 'pickup' | 'place' | 'clean' | 'spotted' | 'complete' | 'dayStart' | 'clockTick') {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;

    switch (type) {
      case 'pickup': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(330, now); // E4
        osc.frequency.setValueAtTime(440, now + 0.08); // A4
        gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

        osc.start(now);
        osc.stop(now + 0.25);
        break;
      }
      case 'place': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
        gain.gain.setValueAtTime(this.masterVolume * 0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case 'clean': {
        // Friction squishy noise!
        // We'll simulate a white noise rub
        const bufferSize = this.ctx.sampleRate * 0.15; // 150ms buffer
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        // Bandpass filter to make it sound like rubbing
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1000;
        filter.Q.value = 2.0;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.masterVolume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
        noise.stop(now + 0.15);
        break;
      }
      case 'spotted': {
        // Warning alarms! Dual tone pitch-sweep drop
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'square';

        osc1.frequency.setValueAtTime(880, now);
        osc1.frequency.exponentialRampToValueAtTime(110, now + 0.4);
        osc2.frequency.setValueAtTime(800, now);
        osc2.frequency.exponentialRampToValueAtTime(100, now + 0.4);

        gain.gain.setValueAtTime(this.masterVolume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start(now);
        osc1.stop(now + 0.4);
        osc2.start(now);
        osc2.stop(now + 0.4);
        break;
      }
      case 'complete': {
        // Victory chime!
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C Major scale arpeggio
        notes.forEach((freq, i) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.connect(gain);
          gain.connect(this.ctx.destination);

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.08);
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(this.masterVolume * 0.3, now + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.08 + 0.4);

          osc.start(now);
          osc.stop(now + i * 0.08 + 0.4);
        });
        break;
      }
      case 'dayStart': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.5);
        gain.gain.setValueAtTime(this.masterVolume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);

        osc.start(now);
        osc.stop(now + 0.6);
        break;
      }
      case 'clockTick': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        gain.gain.setValueAtTime(this.masterVolume * 0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }
    }
  }

  startBGM() {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;
    if (this.isBgmPlaying) return;

    this.isBgmPlaying = true;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const stepTime = 60 / this.currentTempo / 2; // eighth notes

    const playBasslineStep = () => {
      if (!this.isBgmPlaying || !this.ctx || this.isMuted) return;
      const now = this.ctx.currentTime;
      const freq = this.bgmNotes[this.bgmStep];

      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const subOsc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        // a sub-oscillator to add depth and suspension
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(freq * 0.5, now);

        gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
        gain.gain.linearRampToValueAtTime(this.masterVolume * 0.15, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.005, now + stepTime * 1.5);

        osc.connect(gain);
        subOsc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + stepTime * 1.5);
        subOsc.start(now);
        subOsc.stop(now + stepTime * 1.5);
      }

      this.bgmStep = (this.bgmStep + 1) % this.bgmNotes.length;
    };

    // schedule steps
    playBasslineStep();
    this.bgmIntervalId = window.setInterval(playBasslineStep, stepTime * 1000);
  }

  stopBGM() {
    if (this.bgmIntervalId) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
    this.isBgmPlaying = false;
  }
}

export const sound = new SoundManager();
