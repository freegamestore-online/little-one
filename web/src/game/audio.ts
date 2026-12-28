import type { Noise } from "./acts";
import type { Sounds } from "./game";
import type { Voice } from "./voice";

/** All sounds are made here, so there is nothing to download. The cry also opens the mouth: `level()`. */
export class Audio implements Sounds {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private air: AudioBuffer | null = null;
  private crying = 0;
  private age = 0;
  private next = 0;
  private humAt = 0;
  private humming = false;
  private humNote = 0;
  private mouth: { from: number; to: number; k: number }[] = [];
  private clock = 0;
  muted = true;

  constructor(private voice: Voice) {}

  /** Sound may only start from a touch. */
  wake() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!C) return;
        const c = (this.ctx = new C());
        const squash = c.createDynamicsCompressor();
        this.out = c.createGain();
        this.out.gain.value = 0.5;
        this.out.connect(squash).connect(c.destination);
        this.air = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const d = this.air.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch { this.ctx = null; }
  }
  mute(on: boolean) {
    this.muted = on;
    this.voice.muted = on;
    if (on) { this.voice.stop(); void this.ctx?.suspend(); } else this.wake();
  }
  rest(on: boolean) { if (on) { this.voice.stop(); void this.ctx?.suspend(); } else if (!this.muted) this.wake(); }

  private get c() { return !this.muted && this.ctx && this.ctx.state === "running" ? this.ctx : null; }

  /** How far the mouth is open from sound just now, 0..1. Runs on silently when muted. */
  level(): number {
    const t = this.clock;
    let k = 0;
    for (const m of this.mouth) if (t >= m.from && t <= m.to) { const u = (t - m.from) / (m.to - m.from); k = Math.max(k, m.k * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.02)) ** 0.5 * (0.85 + 0.15 * Math.sin(t * 34))); }
    return Number.isFinite(k) ? k : 0;
  }

  tick(dt: number) {
    this.clock += dt;
    if (this.mouth.length > 12) this.mouth = this.mouth.filter((m) => m.to > this.clock);
    if (this.crying > 0 && (this.next -= dt) <= 0) this.next = this.wail();
    if (this.humming && (this.humAt -= dt) <= 0) this.humAt = this.lull();
  }

  /** A voice: a buzzing source through the resonances of a small throat. */
  private sing(at: number, len: number, f: [number, number][], loud: number, vowel: [number, number, number], rough = 0, soft = false) {
    const c = this.c;
    this.mouth.push({ from: this.clock + at, to: this.clock + at + len, k: Math.min(1, loud * 1.6) });
    if (!c) return;
    const t = c.currentTime + at + 0.02, end = t + len;
    const o = c.createOscillator(), g = c.createGain();
    o.type = soft ? "triangle" : "sawtooth";
    o.frequency.setValueAtTime(f[0]![1], t);
    for (const [u, hz] of f) o.frequency.linearRampToValueAtTime(hz, t + u * len);
    const wob = c.createOscillator(), wg = c.createGain();
    wob.frequency.value = 6.4 + Math.random(); wg.gain.value = f[0]![1] * 0.022;
    wob.connect(wg).connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + Math.min(0.09, len * 0.2));
    g.gain.setValueAtTime(loud * 0.9, t + len * 0.62);
    g.gain.linearRampToValueAtTime(0, end);
    const sum = c.createGain();
    for (const [i, hz] of vowel.entries()) {
      const b = c.createBiquadFilter(), bg = c.createGain();
      b.type = "bandpass"; b.frequency.value = hz; b.Q.value = [5, 8, 9][i]!; bg.gain.value = [1.5, 0.85, 0.5][i]!;
      o.connect(b).connect(bg).connect(sum);
    }
    if (soft) { const dry = c.createGain(); dry.gain.value = 0.5; o.connect(dry).connect(sum); }
    if (rough > 0) {
      const n = c.createBufferSource(), nb = c.createBiquadFilter(), ng = c.createGain();
      n.buffer = this.air; n.loop = true; nb.type = "bandpass"; nb.frequency.value = vowel[1]; nb.Q.value = 1.2; ng.gain.value = rough;
      n.connect(nb).connect(ng).connect(sum);
      n.start(t, Math.random() * 0.8); n.stop(end + 0.05);
    }
    sum.connect(g).connect(this.out!);
    o.start(t); o.stop(end + 0.05); wob.start(t); wob.stop(end + 0.05);
  }
  private hiss(at: number, len: number, hz: number, q: number, loud: number, to = hz) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime + at, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.air; n.loop = true;
    b.type = "bandpass"; b.frequency.setValueAtTime(hz, t); b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + len * 0.25); g.gain.linearRampToValueAtTime(0, t + len);
    n.connect(b).connect(g).connect(this.out!);
    n.start(t, Math.random() * 0.8); n.stop(t + len + 0.02);
  }
  private tone(at: number, len: number, hz: number, loud: number, type: OscillatorType = "sine", to = hz) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g).connect(this.out!); o.start(t); o.stop(t + len + 0.02);
  }

  /** Fundamental pitch of a voice by age. */
  private get pitch() { const a = this.age; return a < 1 ? 430 - 30 * a : a < 12 ? 400 - 11.5 * a : Math.max(190, 262 - (a - 12) * 14); }
  private get throat(): [number, number, number] { const k = 1.35 - 0.4 * Math.min(1, this.age / 16); return [820 * k, 1500 * k, 3050 * k]; }

  private wail(): number {
    const k = this.crying, p = this.pitch * (0.95 + Math.random() * 0.12), len = (k > 0.6 ? 0.85 : 0.42) * (0.8 + Math.random() * 0.5);
    this.sing(0, len, [[0, p * 0.82], [0.18, p * (1.08 + 0.16 * k)], [0.6, p * (1.02 + 0.1 * k)], [1, p * 0.72]], 0.16 + 0.4 * k, this.throat, 0.05 + 0.12 * k);
    if (k > 0.6) this.hiss(len + 0.1, 0.24, 1700, 1.4, 0.05, 2600); // the breath in between
    return len + (k > 0.6 ? 0.42 : 0.7 + Math.random() * 2.2);
  }
  cry(level: number, age: number) {
    this.age = age;
    if (level <= 0) this.crying = 0;
    else { if (!this.crying) this.next = 0.2; this.crying = level; }
  }
  giggle(age: number) {
    this.age = age;
    const p = this.pitch, n = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.sing(i * 0.17, 0.105, [[0, p * (1.25 - i * 0.05)], [1, p * (0.95 - i * 0.04)]], 0.24 * (1 - i * 0.09), this.throat, 0.1);
  }
  coo(age: number) {
    this.age = age;
    const p = this.pitch * 0.86;
    this.sing(0, 0.5 + Math.random() * 0.25, [[0, p * 0.9], [0.45, p * 1.18], [1, p]], 0.18, [420 * 1.3, 1050 * 1.3, 2700], 0.02, true);
  }
  hum(on: boolean) { this.humming = on; this.humAt = 0; if (on) this.humNote = 0; }
  /** A slow made-up lullaby in three-four time. */
  private lull(): number {
    const tune: [number, number][] = [[0, 2], [4, 1], [2, 2], [0, 1], [-3, 2], [0, 1], [-5, 3], [-3, 2], [0, 1], [2, 2], [4, 1], [2, 1], [0, 1], [-3, 1], [0, 3]];
    const [n, len] = tune[this.humNote++ % tune.length]!;
    const c = this.c;
    if (c) {
      const t = c.currentTime + 0.02, d = len * 0.44, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), hz = 220 * 2 ** (n / 12);
      o.type = "triangle"; o.frequency.setValueAtTime(hz * 0.985, t); o.frequency.linearRampToValueAtTime(hz, t + 0.09);
      f.type = "lowpass"; f.frequency.value = 520;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.1); g.gain.setValueAtTime(0.18, t + d * 0.75); g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(f).connect(g).connect(this.out!); o.start(t); o.stop(t + d + 0.05);
    }
    return len * 0.44;
  }

  noise(n: Noise) {
    const r = Math.random();
    switch (n) {
      case "suck": this.hiss(0, 0.12, 900, 3, 0.12, 500); this.tone(0.13, 0.07, 240, 0.05, "sine", 150); break;
      case "pat": this.tone(0, 0.09, 150, 0.25, "sine", 80); this.hiss(0, 0.05, 700, 0.8, 0.12); break;
      case "splash": this.hiss(0, 0.32, 1500 + r * 900, 0.7, 0.2, 600); this.tone(0.05, 0.1, 500 + r * 500, 0.05, "sine", 1100 + r * 400); break;
      case "scrub": this.hiss(0, 0.2, 2600 + r * 900, 1.1, 0.07, 1900); break;
      case "chew": this.hiss(0, 0.07, 1300 + r * 600, 1.6, 0.12); this.hiss(0.11, 0.05, 900, 2, 0.07); break;
      case "rustle": this.hiss(0, 0.26, 4200 + r * 1500, 0.8, 0.07, 2600); break;
      case "beep": this.tone(0, 0.09, 1900, 0.05); break;
      case "heart": this.tone(0, 0.11, 78, 0.55, "sine", 48); this.tone(0.15, 0.09, 92, 0.38, "sine", 55); break;
      case "rattle": for (let i = 0; i < 4; i++) this.hiss(i * 0.05, 0.035, 5200 + r * 1000, 3, 0.12); break;
      case "pop": this.tone(0, 0.07, 420 + r * 260, 0.22, "sine", 1300); break;
      case "knock": this.tone(0, 0.06, 620 + r * 140, 0.2, "triangle", 380); this.hiss(0, 0.02, 2400, 1, 0.15); break;
      case "click": this.hiss(0, 0.02, 3000, 1.2, 0.2); break;
      case "strum": { const ch = [[196, 247, 294, 392], [220, 262, 330, 440], [262, 330, 392, 523]][Math.floor(r * 3)]!; ch.forEach((h, i) => this.tone(i * 0.028, 1.1, h, 0.09, "triangle")); break; }
      case "bounce": this.tone(0, 0.13, 190, 0.35, "sine", 95); break;
      case "hum": break;
    }
  }
  chime(kind: "good" | "soft" | "new" | "off") {
    if (kind === "soft") this.tone(0, 0.35, 880, 0.05);
    if (kind === "good") [523, 659, 784].forEach((h, i) => this.tone(i * 0.08, 0.6, h, 0.08));
    if (kind === "new") [392, 523, 659, 784].forEach((h, i) => this.tone(i * 0.13, 0.9, h, 0.07, "triangle"));
    if (kind === "off") { this.tone(0, 0.22, 294, 0.08, "triangle"); this.tone(0.13, 0.3, 262, 0.08, "triangle"); }
  }
  say(text: string) { this.voice.say(text); }
}
