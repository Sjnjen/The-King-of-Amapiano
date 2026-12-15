import type { Track } from './types';
/** Web Audio engine: a synthesized demo loop plus a shared analyser/master gain that HTMLAudioElement playback also uses. */
export class Synth {
  ctx?: AudioContext; master?: GainNode; an?: AnalyserNode; vol = .7; muted = false;
  private noise?: AudioBuffer; private timer?: number; private step = 0; private nextT = 0; private t0 = 0;
  private tr?: Track; private onEnd?: () => void; private src?: MediaElementAudioSourceNode;
  ensure() {
    if (this.ctx) return this.ctx;
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new C(), master = ctx.createGain(), an = ctx.createAnalyser();
    an.fftSize = 128; an.smoothingTimeConstant = .8; master.connect(an); an.connect(ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate), d = n.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    Object.assign(this, { ctx, master, an, noise: n }); this.apply(); return ctx;
  }
  apply() { if (this.master) this.master.gain.value = this.muted ? 0 : this.vol ** 2; }
  attach(el: HTMLAudioElement) { this.ensure(); if (!this.src) { this.src = this.ctx!.createMediaElementSource(el); this.src.connect(this.master!); } }
  async start(t: Track, onEnd: () => void) {
    const ctx = this.ensure(); if (ctx.state === 'suspended') await ctx.resume();
    this.stop(); this.tr = t; this.onEnd = onEnd; this.step = 0; this.nextT = ctx.currentTime + .08; this.t0 = ctx.currentTime;
    this.timer = window.setInterval(() => this.tick(), 40);
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = undefined; }
  async pause() { this.stop(); await this.ctx?.suspend(); }
  async resume() { await this.ctx?.resume(); if (this.tr && !this.timer) this.timer = window.setInterval(() => this.tick(), 40); }
  progress() { return Math.min(1, this.step / 128); }
  elapsed() { return this.ctx ? Math.max(0, this.ctx.currentTime - this.t0) : 0; }
  private tick() {
    const ctx = this.ctx!, bpm = this.tr?.bpm ?? 110;
    while (this.nextT < ctx.currentTime + .15) {
      this.sched(this.step, this.nextT); this.nextT += 60 / bpm / 4; this.step++;
      if (this.step >= 128) { this.stop(); this.onEnd?.(); return; }
    }
  }
  private osc(type: OscillatorType, f1: number, f2: number, t: number, pk: number, dec: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + Math.min(dec, .12));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + dec);
    o.connect(g).connect(this.master!); o.start(t); o.stop(t + dec + .05);
  }
  private sched(s: number, t: number) {
    const ctx = this.ctx!, tr = this.tr!, st = s % 16, bar = Math.floor(s / 16) % 4, root = tr.root ?? 55, sc = tr.sc ?? [0, 3, 7, 10];
    const f = root * (bar % 2 ? 1.335 : 1);
    if (st % 4 === 0) this.osc('sine', 150, 42, t, .9, .28);
    if ([3, 6, 10, 13].includes(st)) { const dg = sc[(st + bar) % 4], fr = f * 2 ** (dg / 12); this.osc('sine', fr * 3.2, fr, t, .8, .4); }
    if (st % 2) {
      const b = ctx.createBufferSource(), h = ctx.createBiquadFilter(), g = ctx.createGain();
      b.buffer = this.noise!; h.type = 'highpass'; h.frequency.value = 7000;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(st % 4 === 3 ? .22 : .12, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + .06);
      b.connect(h).connect(g).connect(this.master!); b.start(t);
    }
    if (st === 0) sc.forEach(dg => {
      const o = ctx.createOscillator(), g = ctx.createGain(), len = 60 / (tr.bpm ?? 110) * 4;
      o.type = 'triangle'; o.frequency.value = f * 4 * 2 ** (dg / 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .25); g.gain.linearRampToValueAtTime(0, t + len * .95);
      o.connect(g).connect(this.master!); o.start(t); o.stop(t + len);
    });
  }
}
