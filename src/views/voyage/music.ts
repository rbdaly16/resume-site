/**
 * A small synthwave loop made in the browser with Web Audio: a soft pad, a slow arpeggio
 * and a sub pulse. Nothing to download. Off until the visitor turns it on.
 */

const BPM = 92;
const BEAT = 60 / BPM;
// Am – F – C – G, two bars each (MIDI notes).
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62],
];
const ARP = [0, 1, 2, 1, 2, 3, 2, 1];
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const KEY = "voyage.music";

export const musicWanted = () => localStorage.getItem(KEY) === "on";

class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private delay: DelayNode | null = null;
  private timer: number | null = null;
  private nextStep = 0;
  private step = 0;

  get playing() {
    return this.timer !== null;
  }

  start() {
    if (this.playing) return;
    localStorage.setItem(KEY, "on");
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx ??= new Ctx();
    const ctx = this.ctx;
    void ctx.resume();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 1.5);
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    // A feedback echo for the arpeggio.
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = BEAT * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.35;
    this.delay.connect(feedback).connect(this.delay);
    this.delay.connect(this.master);
    this.step = 0;
    this.nextStep = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  stop() {
    localStorage.setItem(KEY, "off");
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const ctx = this.ctx;
    const master = this.master;
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      window.setTimeout(() => master.disconnect(), 800);
    }
    this.master = null;
  }

  /** Schedules the next few eighth notes ahead of time so timing stays tight. */
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    while (this.nextStep < ctx.currentTime + 0.25) {
      const bar = Math.floor(this.step / 8);
      const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
      const t = this.nextStep;
      if (this.step % 16 === 0) for (const n of chord) this.pad(hz(n), t, BEAT * 8);
      if (this.step % 4 === 0) this.sub(hz(chord[0] - 24), t);
      const idx = ARP[this.step % ARP.length];
      const note = idx === 3 ? chord[0] + 12 : chord[idx] + 12;
      this.pluck(hz(note), t);
      this.nextStep += BEAT / 2;
      this.step++;
    }
  }

  private pad(freq: number, t: number, length: number) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 1.2);
    gain.gain.linearRampToValueAtTime(0, t + length);
    filter.connect(gain).connect(this.master!);
    for (const detune of [-8, 8]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + length + 0.1);
    }
  }

  private pluck(freq: number, t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain);
    gain.connect(this.master!);
    gain.connect(this.delay!);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  private sub(freq: number, t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + BEAT * 1.6);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + BEAT * 1.7);
  }
}

/** One synth for the whole page, so the music carries on between scenes. */
export const music = new Synth();
