// Web Audio API Marine Hazard Klaxon & Alert Tone Generator

class MarineAlarmAudio {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(isMuted: boolean): void {
    this.muted = isMuted;
    if (isMuted) {
      this.stopLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playAlertPulse(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Dual-tone maritime klaxon pulse (880Hz -> 660Hz)
    const tones: Array<{ freq: number; start: number; dur: number }> = [
      { freq: 880, start: now, dur: 0.16 },
      { freq: 660, start: now + 0.19, dur: 0.22 },
    ];

    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(tone.freq, tone.start);

      gain.gain.setValueAtTime(0.001, tone.start);
      gain.gain.exponentialRampToValueAtTime(0.22, tone.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, tone.start + tone.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(tone.start);
      osc.stop(tone.start + tone.dur + 0.02);
    }
  }

  public startDangerLoop(): void {
    if (this.muted || this.intervalId !== null) return;
    this.playAlertPulse();
    this.intervalId = window.setInterval(() => {
      if (!this.muted) {
        this.playAlertPulse();
      }
    }, 2400);
  }

  public stopLoop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const marineAlarmAudio = new MarineAlarmAudio();
