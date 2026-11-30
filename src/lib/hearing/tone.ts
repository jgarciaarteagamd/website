// Pure-tone generator for the online hearing check (Web Audio).
//
// One sine oscillator routed to ONE headphone channel (left = 0, right = 1) through a gain
// envelope with 25 ms linear rise and fall, so the beeps have no clicks. A presentation is three
// pulses of 225 ms; the reference tone used to set the volume plays until stop().
// Amplitude 1.0 = 0 dBFS (sine peak). Every level is clamped to `maxDbfs`.

export type EarSide = 'right' | 'left';

const RAMP = 0.025;
const PULSE = 0.225;

export const dbfsToGain = (dbfs: number) => 10 ** (dbfs / 20);

export interface ToneRequest {
  frequency: number;
  ear: EarSide | 'both';
  dbfs: number;
  maxDbfs: number;
}

export class ToneEngine {
  private ctx: AudioContext | null = null;
  private active: { stop: () => void } | null = null;

  /** Creates or resumes the audio context. Call it from a tap the first time (iOS). */
  async context(): Promise<AudioContext> {
    if (!this.ctx) {
      // iOS 17+: play through the headphones even with the silent switch on.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
    }
    if (this.ctx.state !== 'running') {
      // resume() can stay pending forever (iOS "interrupted" state, no user gesture):
      // never let it block. wake() tries again on the next tap.
      await Promise.race([this.ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 1000))]);
    }
    return this.ctx;
  }

  /** From a tap or key press: restarts audio the browser paused or interrupted. */
  wake() {
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
  }

  private build(ctx: AudioContext, req: ToneRequest) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = req.frequency;
    const env = ctx.createGain();
    env.gain.value = 0;
    const merger = ctx.createChannelMerger(2);
    osc.connect(env);
    if (req.ear !== 'right') env.connect(merger, 0, 0);
    if (req.ear !== 'left') env.connect(merger, 0, 1);
    merger.connect(ctx.destination);
    const dispose = () => {
      try {
        osc.stop();
      } catch {
        // already stopped
      }
      merger.disconnect();
    };
    return { osc, env, dispose };
  }

  /** Plays three short pulses; resolves when they have finished (or were stopped). */
  async present(req: ToneRequest): Promise<void> {
    this.stop();
    const ctx = await this.context();
    const amp = dbfsToGain(Math.min(req.dbfs, req.maxDbfs));
    const { osc, env, dispose } = this.build(ctx, req);
    const g = env.gain;
    const t0 = ctx.currentTime + 0.02;
    let t = t0;
    for (let i = 0; i < 3; i++) {
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(amp, t + RAMP);
      g.setValueAtTime(amp, t + PULSE - RAMP);
      g.linearRampToValueAtTime(0, t + PULSE);
      t += PULSE * 2;
    }
    osc.start(t0);
    return new Promise((resolve) => {
      const timer = setTimeout(finish, (t - ctx.currentTime) * 1000 + 30);
      const self = this;
      function finish() {
        clearTimeout(timer);
        dispose();
        if (self.active?.stop === stop) self.active = null;
        resolve();
      }
      function stop() {
        const now = ctx.currentTime;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(0, now + RAMP);
        setTimeout(finish, RAMP * 1000 + 10);
      }
      this.active = { stop };
    });
  }

  /** Continuous tone to set the volume; plays until stop(). */
  async startReference(req: ToneRequest): Promise<void> {
    this.stop();
    const ctx = await this.context();
    const amp = dbfsToGain(Math.min(req.dbfs, req.maxDbfs));
    const { osc, env, dispose } = this.build(ctx, req);
    const t0 = ctx.currentTime + 0.02;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(amp, t0 + RAMP);
    osc.start(t0);
    this.active = {
      stop: () => {
        const now = ctx.currentTime;
        env.gain.cancelScheduledValues(now);
        env.gain.setValueAtTime(env.gain.value, now);
        env.gain.linearRampToValueAtTime(0, now + RAMP);
        setTimeout(dispose, RAMP * 1000 + 10);
      },
    };
  }

  stop() {
    const a = this.active;
    this.active = null;
    a?.stop();
  }

  get playing(): boolean {
    return this.active !== null;
  }
}
