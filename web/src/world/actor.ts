import * as THREE from "three";
import type { Child, Face } from "./child";
import { LIMB, Rig, SIZE, Spring, flat } from "./pose";
import { level, sit, type Sat, type Seat } from "./seat";
import { OLDER, POSES, type PoseName } from "./poses";

export type Mood = "calm" | "smile" | "laugh" | "fuss" | "cry" | "sad" | "angry" | "sleepy" | "sleep" | "wonder" | "suck" | "eat" | "talk" | "proud" | "ill" | "yuck" | "bored";

const both = (o: Record<string, number>): Face => {
  const f: Face = {};
  for (const k in o) k.endsWith("*") ? ((f[k.slice(0, -1) + "Left"] = o[k]!), (f[k.slice(0, -1) + "Right"] = o[k]!)) : (f[k] = o[k]!);
  return f;
};
const FACES: Record<Mood, Face> = {
  calm: both({ "eyeBlink*": 0.05, "mouthSmile*": 0.2, "cheekSquint*": 0.1, "browOuterUp*": 0.06 }),
  smile: both({ "mouthSmile*": 0.5, "cheekSquint*": 0.45, "eyeSquint*": 0.3, jawOpen: 0.08, "eyeBlink*": 0.1, "browOuterUp*": 0.1 }),
  laugh: both({ "mouthSmile*": 0.68, "cheekSquint*": 0.7, "eyeSquint*": 0.55, jawOpen: 0.36, "eyeBlink*": 0.22, browInnerUp: 0.15, "mouthUpperUp*": 0.15 }),
  fuss: both({ "mouthFrown*": 0.5, browInnerUp: 0.6, "browDown*": 0.35, "eyeSquint*": 0.45, mouthShrugLower: 0.4, "mouthStretch*": 0.2, "eyeBlink*": 0.2, jawOpen: 0.06 }),
  cry: both({ "mouthFrown*": 0.55, "mouthStretch*": 0.6, browInnerUp: 0.6, "browDown*": 0.7, "eyeSquint*": 0.8, "cheekSquint*": 0.8, "noseSneer*": 0.55, "eyeBlink*": 0.78, jawOpen: 0.5, "mouthUpperUp*": 0.35, "mouthLowerDown*": 0.4 }),
  sad: both({ "mouthFrown*": 0.45, browInnerUp: 0.75, "eyeBlink*": 0.28, mouthShrugLower: 0.35 }),
  angry: both({ "browDown*": 0.95, "mouthPress*": 0.5, "noseSneer*": 0.35, "mouthFrown*": 0.35, "eyeSquint*": 0.35, "eyeBlink*": 0.08 }),
  sleepy: both({ "eyeBlink*": 0.55, browInnerUp: 0.2 }),
  sleep: both({ "eyeBlink*": 1, jawOpen: 0.02 }),
  wonder: both({ "eyeWide*": 0.55, browInnerUp: 0.45, "browOuterUp*": 0.55, jawOpen: 0.16, mouthFunnel: 0.12 }),
  suck: both({ mouthPucker: 0.45, mouthFunnel: 0.35, jawOpen: 0.12, "eyeBlink*": 0.3 }),
  eat: both({ "eyeBlink*": 0.12, "mouthPress*": 0.15 }),
  talk: both({ "eyeBlink*": 0.1, "mouthSmile*": 0.15, "browOuterUp*": 0.12 }),
  proud: both({ "mouthSmile*": 0.42, "cheekSquint*": 0.3, "eyeBlink*": 0.16, "mouthDimple*": 0.3, "browOuterUp*": 0.2 }),
  ill: both({ "eyeBlink*": 0.42, browInnerUp: 0.45, "mouthFrown*": 0.25, jawOpen: 0.05 }),
  yuck: both({ "noseSneer*": 0.8, "browDown*": 0.5, "mouthUpperUp*": 0.4, "mouthFrown*": 0.4, "eyeSquint*": 0.5, "eyeBlink*": 0.25 }),
  bored: both({ "eyeBlink*": 0.36, "mouthFrown*": 0.15, mouthLeft: 0.2, "browOuterUp*": 0.1 }),
};

/** A steady, random-feeling wander. */
const drift = (t: number, s: number) => Math.sin(t * 0.73 + s * 1.7) * 0.5 + Math.sin(t * 1.31 + s * 4.1) * 0.3 + Math.sin(t * 2.3 + s * 9.7) * 0.2;

const SEATED = new Set<PoseName>(["chair", "desk", "phone", "guitar"]);
const ONFLOOR = new Set<PoseName>(["sit", "floor", "book"]);

/** One child, alive: breathing, blinking, looking about, and moving between poses. */
export class Actor {
  rig: Rig;
  root = new THREE.Group();
  mood: Mood = "calm";
  poseName: PoseName = "back";
  /** What the eyes and head follow, in the world. */
  look: THREE.Vector3 | null = null;
  /** 0 limp and asleep .. 1 lively */
  energy = 0.5;
  /** How loud the voice is just now, 0..1; opens the mouth. */
  voice = 0;
  walk = 0; // 0 still, 1 walking on the spot
  shiver = 0;
  private to: Float32Array;
  private body: Spring;
  private lift = 0;
  private face: Face = {};
  private t = Math.random() * 100;
  private blinkAt = 2;
  private blink = 0;
  private gx = 0; private gy = 0; private hx = 0; private hy = 0; private sx = 0; private sy = 0; private sac = 0;
  private step = 0;
  private out = new Float32Array(SIZE);
  private feel: { i: number; w: Float32Array; seat: boolean }[] = [];
  private kicks = [0, 0, 0, 0];
  private jolt = 0;
  private gestures: { name: string; t: number; len: number }[] = [];
  private baby: boolean;
  turnTo = 0;

  constructor(public child: Child) {
    this.rig = new Rig(child);
    this.root.add(child.root);
    this.baby = child.age < 0.95;
    this.to = flat(POSES.back());
    this.body = new Spring(this.to.slice(), 45, 0.95);
    // a scatter of points on the skin, to rest on whatever is underneath
    const { d } = child.kit;
    const extremes = new Map<string, number>();
    for (let i = 0; i < 17000; i++) {
      if (i >= 13380 && i < 14136) continue;
      if (i < 13380 && !d.sw[i * 4]) continue;
      const b = d.si[i * 4]!;
      for (const [k, v] of [["x", [1, 0, 0]], ["X", [-1, 0, 0]], ["y", [0, 1, 0]], ["Y", [0, -1, 0]], ["z", [0, 0, 1]], ["Z", [0, 0, -1]], ["a", [0, -0.7, 0.7]], ["b", [0, -0.7, -0.7]]] as const) {
        const key = b + k, val = child.rest[i * 3]! * v[0]! + child.rest[i * 3 + 1]! * v[1]! + child.rest[i * 3 + 2]! * v[2]!;
        const old = extremes.get(key);
        if (old === undefined || val > child.rest[old * 3]! * v[0]! + child.rest[old * 3 + 1]! * v[1]! + child.rest[old * 3 + 2]! * v[2]!) extremes.set(key, i);
      }
    }
    for (const i of new Set(extremes.values())) {
      const main = d.bones[d.si[i * 4]!]!;
      this.feel.push({ i, w: Float32Array.from([0, 1, 2, 3].map((k) => d.sw[i * 4 + k]! / 255)), seat: main === "pelvis" || main.startsWith("thigh") || main === "spine_01" });
    }
  }

  /** The height at which a sitting body rests, once a seat is known. */
  private rest = NaN;
  pose(n: PoseName, now = false, seat?: Seat): Sat | undefined {
    this.poseName = n;
    this.to = flat(((this.child.age >= 10 && OLDER[n]) || POSES[n])());
    let sat: Sat | undefined;
    this.rest = NaN;
    if (seat && SEATED.has(n)) {
      this.child.root.position.y = 0;
      sat = sit(this.child, this.rig, this.to, seat);
      this.rest = sat.y;
      this.rig.set(this.body.x);
    }
    if (ONFLOOR.has(n)) {
      this.child.root.position.y = 0;
      level(this.child, this.rig, this.to);
      this.rig.set(this.body.x);
    }
    if (now) {
      this.body.jump(this.to);
      this.lift = NaN;
    }
    return sat;
  }
  gesture(name: "wave" | "clap" | "jump" | "stretch" | "startle" | "nod" | "shake" | "hug" | "yawn" | "cough" | "point", len = 2) {
    if (name === "startle") this.jolt = 1;
    this.gestures = this.gestures.filter((g) => g.name !== name);
    this.gestures.push({ name, t: 0, len });
  }

  update(dt: number) {
    dt = Math.min(dt, 0.1);
    const t = (this.t += dt * (this.mood === "sleep" ? 0.35 : 1));
    const e = this.energy, m = this.mood;
    const asleep = m === "sleep";
    const base = this.to;
    const p = this.out;
    p.set(base);
    // overlays on the target, so that everything passes through the springs
    const lying = Math.abs(base[3]!) > 0.6;
    const rate = m === "cry" ? 3.4 : 1.1;
    const am = asleep ? 0.03 : (lying && this.baby ? 0.1 + 0.34 * e : 0.03 + 0.05 * e) * (m === "cry" ? 1.35 : 1);
    (["L", "R", "l", "r"] as const).forEach((k, i) => {
      const o = LIMB[k];
      const leg = i > 1;
      for (let c = 0; c < 6; c++) p[o + c]! += drift(t * rate * (leg ? 1.2 : 1), i * 13 + c * 3) * am * (leg && !lying ? 0.05 : 1) * (c > 2 ? 1.25 : 0.8);
      if (!leg) p[o + 12]! += drift(t * 0.7, i * 5 + 40) * (asleep ? 0.03 : 0.22) * (this.baby ? 1.2 : 0.5);
      if (lying && this.baby && !asleep) {
        // kicks: a leg shoots out and folds again
        this.kicks[i]! -= dt * (m === "cry" ? 3 : 1.6);
        if (this.kicks[i]! < -1 - Math.random() * 3 / (0.2 + e * (m === "cry" ? 2.5 : 1))) this.kicks[i] = 1;
        const q = Math.max(0, Math.sin(Math.max(0, this.kicks[i]!) * Math.PI));
        if (leg) {
          p[o + 3]! += (k === "l" ? 0.3 : -0.3) * q; p[o + 4]! += -0.35 * q; p[o + 5]! += 1.1 * q;
          p[o + 1]! += -0.3 * q;
        } else {
          p[o]! += 0.2 * q * (k === "L" ? 1 : -1); p[o + 2]! += 0.5 * q; p[o + 5]! += 0.5 * q;
        }
      }
    });
    if (m === "cry" && lying) for (const o of [LIMB.L, LIMB.R]) p[o + 12] = 1;
    // breath
    const breathe = Math.sin(t * (this.baby ? 4.2 : 2) * (asleep ? 1.9 : 1));
    p[6]! += breathe * -0.018;
    if (m === "cry") { p[6]! += Math.sin(t * 6) * 0.05; p[9]! += Math.sin(t * 3) * 0.05; p[10]! += drift(t * 2, 77) * 0.35; }
    if (m === "laugh") { p[6]! += Math.sin(t * 17) * 0.025; p[9]! -= 0.08; }
    if (!lying && !asleep) { p[7]! += drift(t * 0.5, 3) * 0.08; p[8]! += drift(t * 0.4, 8) * 0.04; p[11]! += drift(t * 0.35, 21) * 0.07; }
    if (asleep && !lying) p[9]! += 0.3;
    if (this.jolt > 0) {
      const j = Math.sin(Math.min(1, (1 - this.jolt) * 3) * Math.PI * 0.5) * Math.min(1, this.jolt * 2);
      for (const [o, s] of [[LIMB.L, 1], [LIMB.R, -1]] as const) { p[o]! += s * 0.9 * j; p[o + 3]! += s * 0.9 * j; p[o + 2]! += 0.5 * j; p[o + 12] = 0.05; }
      this.jolt -= dt * 0.9;
    }
    if (this.walk > 0.01) this.pace(p, dt);
    for (const g of this.gestures) this.play(p, g, dt);
    this.gestures = this.gestures.filter((g) => g.t < g.len);
    if (this.shiver) for (const o of [LIMB.L, LIMB.R]) { p[o + 3]! += Math.sin(t * 60) * 0.03 * this.shiver; }

    // eyes lead, then the head
    this.child.root.updateMatrixWorld();
    if (!asleep) this.glance(p, dt, lying);
    this.body.step(p, dt, this.jolt > 0 ? 160 : this.walk > 0.1 ? 110 : m === "cry" ? 70 : this.baby ? 38 : 48);
    this.rig.set(this.body.x);
    this.ground(dt);

    this.mimic(dt, asleep, breathe);
  }

  /** Walking, a toddler's wide and wobbly, a teenager's loose. */
  private pace(p: Float32Array, dt: number) {
    const age = this.child.age, w = this.walk;
    const f = age < 2 ? 1.75 : 1.5 - Math.min(0.5, age * 0.03);
    this.step += dt * f * Math.PI * 2 * 0.62;
    const s = this.step, amp = (age < 2 ? 0.3 : 0.42) * w;
    for (const [leg, arm, ph] of [[LIMB.l, LIMB.R, 0], [LIMB.r, LIMB.L, Math.PI]] as const) {
      const sw = Math.sin(s + ph), up = Math.max(0, Math.cos(s + ph));
      p[leg + 2]! += sw * amp + up * 0.2 * w;
      p[leg + 5]! += sw * amp - up * (age < 2 ? 0.75 : 0.85) * w;
      p[leg + 7]! += -up * 0.4 * w;
      if (age >= 2) { p[arm + 2]! += sw * amp * 0.75; p[arm + 5]! += sw * amp * 0.6 + 0.12 * w; }
    }
    p[8]! += Math.sin(s) * (age < 2 ? 0.1 : 0.03) * w;
    p[7]! += Math.sin(s) * 0.06 * w;
  }

  private play(p: Float32Array, g: { name: string; t: number; len: number }, dt: number) {
    g.t += dt;
    const k = Math.min(1, g.t * 4, (g.len - g.t) * 3), s = Math.max(0, k);
    const set = (o: number, v: number[]) => v.forEach((x, i) => (p[o + i] = p[o + i]! * (1 - s) + x * s));
    const w = Math.sin(g.t * 11);
    if (g.name === "wave") set(LIMB.L, [0.7, -0.35, 0.42, 0.28 + w * 0.3, 0.9, 0.3, 0.15 + w * 0.45, 0.95, 0.1, -0.1, 0, 0.98, 0.1]);
    if (g.name === "clap") {
      const c = 0.5 + 0.5 * Math.sin(g.t * 16);
      set(LIMB.L, [0.36, -0.7, 0.62, -0.42 + 0.5 * c, 0.42, 0.75, -0.2 + 0.2 * c, 0.6, 0.76, -0.95, 0.1, -0.1, 0.05]);
      set(LIMB.R, [-0.36, -0.7, 0.62, 0.42 - 0.5 * c, 0.42, 0.75, 0.2 - 0.2 * c, 0.6, 0.76, 0.95, 0.1, -0.1, 0.05]);
    }
    if (g.name === "jump") {
      const c = Math.abs(Math.sin(g.t * 5.5));
      p[1]! += c * 0.12 * s;
      for (const [o, d] of [[LIMB.L, 1], [LIMB.R, -1]] as const) set(o, [0.6 * d, 0.7, 0.2, 0.15 * d, 0.95, 0.2, 0.05 * d, 0.98, 0.1]);
      for (const o of [LIMB.l, LIMB.r]) { p[o + 2]! += (1 - c) * 0.35 * s; p[o + 5]! -= (1 - c) * 0.45 * s; }
    }
    if (g.name === "stretch" || g.name === "yawn")
      for (const [o, d] of [[LIMB.L, 1], [LIMB.R, -1]] as const) set(o, [0.75 * d, 0.6, 0.05, 0.3 * d, 0.95, -0.05, 0.1 * d, 0.98, 0, -0.2 * d, 0, 0.95, 0.9]);
    if (g.name === "nod") p[9]! += Math.sin(g.t * 9) * 0.16 * s;
    if (g.name === "shake") p[10]! += Math.sin(g.t * 9) * 0.35 * s;
    if (g.name === "cough") { const c = Math.max(0, Math.sin(g.t * 8)); p[6]! += 0.22 * c * s; p[9]! += 0.2 * c * s; set(LIMB.L, [0.3, -0.8, 0.55, -0.55, 0.7, 0.45, -0.75, 0.6, 0.2, 0, 0.1, -0.98, 0.9]); }
    if (g.name === "hug") for (const [o, d] of [[LIMB.L, 1], [LIMB.R, -1]] as const) set(o, [0.42 * d, -0.1, 0.9, -0.1 * d, 0.2, 0.97, -0.5 * d, 0.1, 0.85, -0.9 * d, 0, -0.3, 0.2]);
    if (g.name === "point") set(LIMB.R, [-0.35, -0.25, 0.9, -0.1, 0.1, 0.99, 0, 0.05, 1, 0.9, 0, 0.1, 0.5]);
  }

  private glance(p: Float32Array, dt: number, lying: boolean) {
    const b = this.child.bones;
    this.sac -= dt;
    if (this.sac < 0) {
      this.sac = 0.7 + Math.random() * 2.6;
      const wide = this.look ? 0.05 : 0.45;
      this.sx = (Math.random() - 0.5) * wide * 2;
      this.sy = (Math.random() - 0.5) * wide * 0.8;
    }
    let ax = this.sx, ay = this.sy;
    if (this.look) {
      const chest = b.spine_03!;
      const v = this.look.clone().sub(b.head!.getWorldPosition(new THREE.Vector3()));
      v.applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
      ax += Math.atan2(v.x, Math.max(0.05, v.z));
      ay += Math.asin(Math.max(-1, Math.min(1, v.y)));
    }
    const slow = this.child.age < 0.2 ? 1.6 : 4;
    const hx = Math.max(-0.95, Math.min(0.95, ax)) * (lying ? 0.75 : 0.65), hy = Math.max(-0.7, Math.min(0.7, ay)) * 0.6;
    this.hx += (hx - this.hx) * Math.min(1, dt * slow);
    this.hy += (hy - this.hy) * Math.min(1, dt * slow);
    const down = p[9]!;
    p[10]! += this.hx;
    p[9] = this.look ? down * 0.35 - this.hy : down - this.hy;
    const ex = Math.max(-0.42, Math.min(0.42, ax - this.hx)), ey = Math.max(-0.3, Math.min(0.28, ay - this.hy + (this.look ? down * 0.2 : 0)));
    const fast = Math.min(1, dt * (this.child.age < 0.2 ? 9 : 22));
    this.gx += (ex - this.gx) * fast;
    this.gy += (ey - this.gy) * fast;
  }

  /** Puts the body in its pose at once, and says how high it rests. */
  settle() {
    this.child.root.position.y = 0;
    this.rig.set(this.to);
    this.lift = NaN;
    this.ground(0);
    const l = this.lift;
    this.child.root.position.y = 0;
    return l;
  }
  /** Rests the body on the surface at y = 0 of its root. */
  private ground(dt: number) {
    const c = this.child, d = c.kit.d;
    const seat = SEATED.has(this.poseName);
    c.root.position.y = 0;
    c.root.updateMatrixWorld(true);
    const inv = this.root.matrixWorld.clone().invert();
    const ms = c.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).multiply(c.skeleton.boneInverses[i]!));
    const v = new THREE.Vector3(), a = new THREE.Vector3();
    let low = 1e9;
    for (const f of this.feel) {
      if (seat && !f.seat) continue;
      a.set(0, 0, 0);
      for (let k = 0; k < 4; k++) if (f.w[k]) a.addScaledVector(v.fromArray(c.rest, f.i * 3).applyMatrix4(ms[d.si[f.i * 4 + k]!]!), f.w[k]!);
      if (a.y < low) low = a.y;
    }
    const jump = this.gestures.some((g) => g.name === "jump") ? Math.max(0, this.body.x[1]! - this.to[1]!) * c.size.height : 0;
    const want = seat && !Number.isNaN(this.rest) ? this.rest : -low + (seat ? 0.004 : 0.002) + jump;
    this.lift = Number.isNaN(this.lift) ? want : this.lift + (want - this.lift) * Math.min(1, dt * 25);
    c.root.position.y = this.lift;
    c.root.updateMatrixWorld(true);
  }

  private mimic(dt: number, asleep: boolean, breathe: number) {
    const m = this.mood, t = this.t;
    const want: Face = { ...FACES[m] };
    if (this.child.age > 9 && m !== "sleep") {
      // from about ten the lids rest lower and the brows do less
      const old = Math.min(1, (this.child.age - 9) / 4);
      for (const s of ["Left", "Right"]) {
        want["eyeBlink" + s] = Math.max(want["eyeBlink" + s] ?? 0, (m === "wonder" ? 0.03 : 0.09) * old);
        if (want["browOuterUp" + s]) want["browOuterUp" + s]! *= 1 - 0.6 * old;
      }
      if (want.browInnerUp) want.browInnerUp *= 1 - 0.45 * old;
      if (m === "calm" || m === "talk") {
        // an easy face is never quite still or even: a slight smile that comes and goes, more on one side
        const k = old * (0.13 + 0.07 * Math.sin(t * 0.37) + 0.04 * Math.sin(t * 0.91 + 1));
        want.mouthSmileLeft = (want.mouthSmileLeft ?? 0) + k * 1.3; want.mouthSmileRight = (want.mouthSmileRight ?? 0) + k * 0.8;
        want.mouthDimpleLeft = 0.16 * old;
        for (const s of ["Left", "Right"]) { want["cheekSquint" + s] = (want["cheekSquint" + s] ?? 0) + 0.12 * old; want["eyeSquint" + s] = 0.16 * old; }
        want.browOuterUpRight = (want.browOuterUpRight ?? 0) + 0.08 * old * (1 + Math.sin(t * 0.23));
      }
    }
    this.blinkAt -= dt;
    if (this.blinkAt < 0 && !asleep) {
      this.blink = 1;
      this.blinkAt = (this.child.age < 0.5 ? 5 : 2.6) + Math.random() * 3;
    }
    const jaw = want.jawOpen ?? 0;
    if (m === "cry") {
      const c = 0.5 + 0.5 * Math.sin(t * 3.1);
      want.jawOpen = this.voice ? 0.15 + 0.62 * this.voice : jaw * (0.45 + 0.75 * c);
      want.tongueOut = 0;
    } else if (m === "suck") {
      const c = Math.sin(t * 6.5);
      want.jawOpen = 0.1 + 0.07 * c; want.mouthPucker = 0.45 + 0.12 * c; want.cheekPuff = -0.25 - 0.2 * c;
    } else if (m === "eat") {
      const c = Math.sin(t * 8);
      want.jawOpen = 0.05 + 0.08 * Math.max(0, c); want.mouthPucker = 0.12 - 0.1 * c; want.jawLeft = 0.15 * Math.cos(t * 4);
    } else if (this.voice > 0.02) {
      want.jawOpen = Math.max(jaw, this.voice * 0.42);
      want.mouthFunnel = (want.mouthFunnel ?? 0) + 0.25 * this.voice * (0.5 + 0.5 * Math.sin(t * 5));
      want.mouthPucker = 0.2 * Math.max(0, Math.sin(t * 7.3)) * this.voice;
    } else if (m === "laugh") want.jawOpen = jaw + 0.08 * Math.sin(t * 17);
    for (const g of this.gestures) {
      if (g.name === "yawn") { const s = Math.sin(Math.min(1, g.t / g.len) * Math.PI); want.jawOpen = 0.8 * s; want.eyeBlinkLeft = want.eyeBlinkRight = Math.max(0.3, s); want.noseSneerLeft = want.noseSneerRight = 0.4 * s; }
      if (g.name === "cough") { want.jawOpen = 0.3 * Math.max(0, Math.sin(g.t * 8)); want.eyeBlinkLeft = want.eyeBlinkRight = 0.85; }
    }
    const look = this.gy;
    const f = this.face;
    for (const k of new Set([...Object.keys(f), ...Object.keys(want)])) {
      const v = f[k] ?? 0, w = want[k] ?? 0;
      const quick = k === "jawOpen" || k.startsWith("mouthP") ? 16 : k.startsWith("eyeB") ? 12 : 6;
      const n = v + (w - v) * Math.min(1, dt * quick);
      f[k] = Math.abs(n) < 0.002 && !w ? 0 : n;
    }
    this.blink = Math.max(0, this.blink - dt * 5.5);
    const bl = this.blink > 0.5 ? (1 - this.blink) * 2 : this.blink * 2;
    const show: Face = { ...f };
    for (const s of ["Left", "Right"]) show[`eyeBlink${s}`] = Math.min(1, Math.max(f[`eyeBlink${s}`] ?? 0, bl) + (asleep ? 0 : Math.max(0, -look) * 0.75));
    if (look > 0) show.eyeWideLeft = show.eyeWideRight = (show.eyeWideLeft ?? 0) + look * 0.5;
    show.noseFlare = 0;
    delete show.noseFlare;
    void breathe;
    this.child.express(show);
    this.child.lookAt(this.gx, this.gy);
  }
}
