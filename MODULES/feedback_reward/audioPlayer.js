window.AudioFeedbackPlayer = class AudioFeedbackPlayer {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.muted = false;
  }

 ensureContext() {
  if (!this.ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) this.ctx = new AudioCtx();
  }
}

  async preload(entries = []) {
    this.ensureContext();
    if (!this.ctx) return;

    await Promise.all(
      entries.map(async ({ key, url }) => {
        try {
          const res = await fetch(url);
          const arr = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, buf);
        } catch {
          // Fallback chime handles missing audio files
        }
      })
    );
  }

  play(key) {
    if (
      this.muted ||
      document.body.classList.contains("calm-mode")
    ) {
      return;
    }

    this.ensureContext();

    if (!this.ctx) return;

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    const buffer = this.buffers.get(key);
    if (buffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.ctx.destination);
      src.start(0);
      return;
    }

    // Soft chime fallback (no harsh buzzer per zero-punishment spec)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = key === "success" ? 660 : 390;
    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.19);
  }
};