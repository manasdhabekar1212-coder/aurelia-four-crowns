// Procedural Web Audio API soundscapes (zero external MP3 dependencies)

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private masterGain: GainNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (!this.ctx) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0;
        this.masterGain.connect(this.ctx.destination);

        // Filtered noise bed for wind/rain/sandstorm ambience
        const bufferSize = this.ctx.sampleRate * 3;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          output[i] = (b0 + b1 + b2 + white * 0.04) * 0.6;
        }
        this.noiseNode = this.ctx.createBufferSource();
        this.noiseNode.buffer = noiseBuffer;
        this.noiseNode.loop = true;

        this.noiseFilter = this.ctx.createBiquadFilter();
        this.noiseFilter.type = 'lowpass';
        this.noiseFilter.frequency.value = 420;

        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.25;

        this.noiseNode.connect(this.noiseFilter);
        this.noiseFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);
        this.noiseNode.start();
      } catch {
        return false;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.enabled = !this.enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.22 : 0.0, this.ctx.currentTime, 0.25);
    }
    return this.enabled;
  }

  public updateWeather(weather: string): void {
    if (!this.ctx || !this.noiseFilter || !this.windGain) return;
    const t = this.ctx.currentTime;
    if (weather === 'rain' || weather === 'thunderstorm') {
      this.noiseFilter.frequency.setTargetAtTime(1400, t, 0.8);
      this.windGain.gain.setTargetAtTime(weather === 'thunderstorm' ? 0.42 : 0.3, t, 0.8);
    } else if (weather === 'sandstorm') {
      this.noiseFilter.frequency.setTargetAtTime(620, t, 0.8);
      this.windGain.gain.setTargetAtTime(0.45, t, 0.8);
    } else if (weather === 'snow') {
      this.noiseFilter.frequency.setTargetAtTime(340, t, 0.8);
      this.windGain.gain.setTargetAtTime(0.26, t, 0.8);
    } else {
      this.noiseFilter.frequency.setTargetAtTime(260, t, 0.8);
      this.windGain.gain.setTargetAtTime(0.12, t, 0.8);
    }
  }

  public playFootstep(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 70 + Math.random() * 25;
    osc.frequency.setValueAtTime(base, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(32, this.ctx.currentTime + 0.06);
    g.gain.setValueAtTime(0.08, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.07);
  }

  public playChime(freq = 523.25): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.25);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  public playThunder(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 1.4);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 120;
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.6);
  }
}

export const audioEngine = new AmbientAudioEngine();
