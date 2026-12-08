// Procedural sound: every noise the game makes is synthesized, no assets.
// One job: WebAudio bleeps, thumps, cheers, and the whistle.
export function makeAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    },
    tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null) {
      if (!this.ensure() || this.muted) return;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    noise(dur, vol = 0.25, filterFreq = 1200) {
      if (!this.ensure() || this.muted) return;
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t0);
    },
    kick() { this.tone(140, 0.12, 'sine', 0.5, 55); this.noise(0.06, 0.2, 900); },
    bounce() { this.tone(220, 0.07, 'square', 0.12, 160); },
    pass() { this.noise(0.12, 0.12, 2400); },
    trick() { this.tone(660, 0.1, 'sine', 0.2, 990); },
    save() { this.noise(0.18, 0.3, 800); this.tone(180, 0.15, 'triangle', 0.25, 90); },
    whistle(long = false) {
      this.tone(2350, long ? 0.55 : 0.22, 'square', 0.1);
      if (long) setTimeout(() => this.tone(2350, 0.4, 'square', 0.1), 650);
    },
    goalCheer() {
      // Crowd swell + a little goal-horn chord.
      this.noise(1.6, 0.4, 900);
      this.tone(220, 0.9, 'sawtooth', 0.16);
      this.tone(277, 0.9, 'sawtooth', 0.14);
      this.tone(330, 0.9, 'sawtooth', 0.14);
      setTimeout(() => this.tone(440, 0.5, 'sawtooth', 0.12), 300);
    },
    setMuted(m) { this.muted = m; },
  };
}
