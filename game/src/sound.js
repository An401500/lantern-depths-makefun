// Synthesized sound for Lantern Depths: no audio files, everything is
// WebAudio oscillators and filtered noise, started on the first key press
// or click so the browser's autoplay rules are respected.

export class LanternSound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambient = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  // A low cave hum: two detuned sines through a slow-breathing filter.
  startAmbient() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(filter.frequency);
    for (const freq of [55, 82.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    filter.connect(gain).connect(this.master);
    lfo.start();
    this.ambient = gain;
  }

  tone(freq, seconds, { type = 'sine', volume = 0.16, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  noise(seconds, { volume = 0.12, from = 900, to = 300, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
  }

  step(sprinting) {
    this.noise(0.07, { volume: sprinting ? 0.05 : 0.03, from: 500, to: 180 });
  }

  bump() {
    this.tone(90, 0.09, { type: 'triangle', volume: 0.08, slideTo: 60 });
  }

  ember() {
    this.tone(1320, 0.16, { volume: 0.1 });
    this.tone(1760, 0.22, { volume: 0.07, delay: 0.05 });
  }

  oil() {
    this.tone(420, 0.2, { type: 'triangle', volume: 0.12, slideTo: 640 });
    this.noise(0.18, { volume: 0.04, from: 1200, to: 2400 });
  }

  key() {
    for (const [i, freq] of [880, 1174, 1568].entries()) {
      this.tone(freq, 0.24, { volume: 0.11, delay: i * 0.09 });
    }
  }

  unlock() {
    this.noise(0.22, { volume: 0.14, from: 300, to: 90 });
    this.tone(196, 0.4, { type: 'triangle', volume: 0.14, delay: 0.08 });
    this.tone(392, 0.5, { volume: 0.1, delay: 0.16 });
  }

  flare() {
    this.noise(0.45, { volume: 0.16, from: 2600, to: 500 });
    this.tone(1046, 0.4, { volume: 0.06, slideTo: 1568 });
  }

  hurt() {
    this.tone(330, 0.3, { type: 'sawtooth', volume: 0.1, slideTo: 110 });
    this.noise(0.25, { volume: 0.1, from: 800, to: 200 });
  }

  wraithNear() {
    this.tone(1174, 0.7, { volume: 0.035, slideTo: 1108 });
    this.tone(1244, 0.7, { volume: 0.025, slideTo: 1174, delay: 0.04 });
  }

  descend() {
    for (const [i, freq] of [523, 440, 349, 262].entries()) {
      this.tone(freq, 0.34, { type: 'triangle', volume: 0.12, delay: i * 0.13 });
    }
  }

  fanfare() {
    for (const [i, freq] of [523, 659, 784, 1046, 1318].entries()) {
      this.tone(freq, 0.55, { volume: 0.12, delay: i * 0.14 });
    }
    this.noise(0.9, { volume: 0.05, from: 3000, to: 5000, delay: 0.3 });
  }

  gameOver() {
    for (const [i, freq] of [392, 330, 262, 196].entries()) {
      this.tone(freq, 0.5, { type: 'triangle', volume: 0.11, delay: i * 0.2 });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
