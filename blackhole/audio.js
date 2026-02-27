// ─── audio.js ── optional mic for blow detection ──────────────

class AudioAnalyzer {
  constructor() {
    this.enabled = false;
    this.blowIntensity = 0;
    this.smoothBlow = 0;
    this.audioContext = null;
    this.analyser = null;
    this.dataArray = null;
  }

  async init() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = this.audioContext.createMediaStreamSource(stream);

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;

      source.connect(this.analyser);

      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      this.enabled = true;
      return true;
    } catch (err) {
      console.warn('Mic not available:', err.message);
      this.enabled = false;
      return false;
    }
  }

  update() {
    if (!this.enabled || !this.analyser) {
      this.smoothBlow = lerp(this.smoothBlow, 0, 0.1);
      return;
    }

    this.analyser.getByteFrequencyData(this.dataArray);

    // Focus on low-mid frequencies (blow sounds)
    let sum = 0;
    let count = 0;
    // bins 2-15 roughly correspond to low frequencies typical of blowing
    for (let i = 2; i < 15 && i < this.dataArray.length; i++) {
      sum += this.dataArray[i];
      count++;
    }
    let avg = count > 0 ? sum / count / 255 : 0;

    // threshold to filter noise
    this.blowIntensity = avg > 0.15 ? (avg - 0.15) / 0.85 : 0;
    this.smoothBlow = lerp(this.smoothBlow, this.blowIntensity, 0.15);
  }

  getBlowIntensity() {
    return this.smoothBlow;
  }
}
