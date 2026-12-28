import * as THREE from "three";
import type { Child } from "./child";
import { LIMB, type Rig } from "./pose";

/** Something to sit on, measured from the spot: y up from the top of the seat, z towards the front. */
export interface Seat {
  front: number; // the front edge
  back?: { z: number; tilt: number; lean?: boolean }; // the backrest where it meets the seat
  floor: number; // how far down the floor is
  board?: number; // a table or tray, this far above the seat
  deep?: boolean; // deep and soft: short legs lie stretched out on it
  fits?: boolean; // the seat is set to the child's thigh, as good high chairs are
}
/** How a child sits on it. */
export interface Sat { z: number; y: number; front: number; sole: number }

const SIDES = [["l", 1], ["r", 2]] as const;
type Zone = "bottom" | "knee" | "calf" | "foot" | "hand";
const pts = new WeakMap<Child, { i: number; zone: Zone; side: 0 | 1 | 2 }[]>();
/** The skin that meets the furniture, with the part it belongs to. */
function skinOf(c: Child) {
  let l = pts.get(c);
  if (l) return l;
  l = [];
  const { d } = c.kit;
  const y = (n: string) => c.skeleton.boneInverses[d.bones.indexOf(n)]!.clone().invert().elements[13]!;
  const hip = y("thigh_l"), knee = y("calf_l"), heel = y("foot_l");
  for (let i = 0; i < 13380; i++) {
    if (!d.sw[i * 4]) continue;
    const b = d.bones[d.si[i * 4]!]!, side = b.endsWith("_l") ? 1 : b.endsWith("_r") ? 2 : 0, h = c.rest[i * 3 + 1]!;
    const down = (hip - h) / (hip - knee), low = (knee - h) / (knee - heel);
    if (b === "pelvis" || b === "spine_01" || (b.startsWith("thigh") && down < 0.35)) l.push({ i, zone: "bottom", side: 0 });
    else if (b.startsWith("thigh") && down > 0.62 && down < 0.9) l.push({ i, zone: "knee", side });
    else if (b.startsWith("calf") && low > 0.1 && low < 0.6) l.push({ i, zone: "calf", side });
    else if (/^(foot|ball)/.test(b)) l.push({ i, zone: "foot", side });
    else if (/^(hand|index|middle|ring|pinky)/.test(b)) l.push({ i, zone: "hand", side });
  }
  pts.set(c, l);
  return l;
}

/** Every point of the skin where the pose puts it, in the child's own space. */
export function posed(c: Child, list: { i: number }[]): Float32Array {
  const { d } = c.kit, o = new Float32Array(list.length * 3);
  c.root.updateMatrixWorld(true);
  const inv = c.root.matrixWorld.clone().invert();
  const ms = c.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).multiply(c.skeleton.boneInverses[i]!).elements);
  list.forEach(({ i }, n) => {
    const x = c.rest[i * 3]!, y = c.rest[i * 3 + 1]!, z = c.rest[i * 3 + 2]!;
    for (let k = 0; k < 4; k++) {
      const w = d.sw[i * 4 + k]! / 255;
      if (!w) continue;
      const m = ms[d.si[i * 4 + k]!]!;
      for (let r = 0; r < 3; r++) o[n * 3 + r]! += w * (m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!);
    }
  });
  return o;
}

/** How far the foot bone points down when the sole is flat. */
function footSlope(c: Child) {
  const m = (n: string) => c.skeleton.boneInverses[c.kit.d.bones.indexOf(n)]!.clone().invert().elements;
  const a = m("foot_l"), b = m("ball_l");
  return Math.atan2(a[13]! - b[13]!, b[14]! - a[14]!);
}

/** On the floor the bottom and the legs both rest: the legs are turned at the hip until they do. */
export function level(c: Child, rig: Rig, p: Float32Array) {
  const skin = skinOf(c), was = p.slice();
  for (const [l, side] of SIDES) {
    let a = -0.6, b = 0.6;
    const gap = (x: number) => {
      const s = Math.sin(x), k = Math.cos(x), o = LIMB[l];
      for (const at of [0, 3, 6, 9]) { const y = was[o + at + 1]!, z = was[o + at + 2]!; p[o + at + 1] = y * k - z * s; p[o + at + 2] = y * s + z * k; }
      rig.set(p);
      const q = posed(c, skin);
      let seat = 1e9, leg = 1e9;
      skin.forEach((v, n) => { const y = q[n * 3 + 1]!; if (v.zone === "bottom") seat = Math.min(seat, y); else if (v.side === side && v.zone !== "hand") leg = Math.min(leg, y); });
      return leg - seat;
    };
    // turning by more brings the leg down
    for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (gap(m) > 0) a = m; else b = m; }
    gap((a + b) / 2);
  }
}

/** Changes a sitting pose until the body rests on this seat: thighs flat, knees over the edge, feet on the floor if they reach. */
export function sit(c: Child, rig: Rig, p: Float32Array, s: Seat): Sat {
  const H = c.size.height, skin = skinOf(c);
  const tilt = s.back?.lean ? s.back.tilt : 0;
  if (s.back?.lean) { p[3] = -tilt; p[6] = 0.03; p[7] = p[8] = 0; }
  // limbs are written as the body sees them, so a leaning body needs its legs turned back
  const aim = (o: number, x: number, down: number) => { const a = down + tilt; p[o] = x; p[o + 1] = -Math.sin(a); p[o + 2] = Math.cos(a); };
  const low = (zone: Zone, side: 0 | 1 | 2, axis: 1 | 2 = 1) => {
    let v = 1e9;
    const q = posed(c, skin);
    skin.forEach((k, n) => { if (k.zone === zone && (!side || k.side === side)) v = Math.min(v, q[n * 3 + axis]!); });
    return v;
  };
  /** Finds where a falling measure crosses zero, and leaves the pose there. */
  const solve = (a: number, b: number, f: (x: number) => number) => {
    for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; }
    f((a + b) / 2);
  };
  const wide = SIDES.map(([l]) => Math.max(-0.4, Math.min(0.4, p[LIMB[l]]!)));
  SIDES.forEach(([l, side], n) => solve(-0.3, 0.6, (x) => { aim(LIMB[l], wide[n]!, x); rig.set(p); return low("knee", side) - low("bottom", 0); }));
  rig.set(p);
  const seat = low("bottom", 0), floor = seat - s.floor;
  const rest = () => (s.back ? s.back.z - low("bottom", 0, 2) - 0.006 : 0);
  // does the back of the knee reach the edge?
  SIDES.forEach(([l], n) => aim(LIMB[l] + 3, wide[n]! * 0.2, Math.PI / 2));
  rig.set(p);
  const short = !!s.deep && rest() + Math.min(low("calf", 1, 2), low("calf", 2, 2)) < s.front;
  const slope = footSlope(c);
  let sole = 0;
  SIDES.forEach(([l, side], n) => {
    const o = LIMB[l] + 3, sx = wide[n]! * 0.2;
    // the shin, from hanging straight to stretched forward, and the sole flat
    const flat = (x: number) => { aim(o, sx, Math.PI / 2 - x); aim(o + 3, wide[n]! * 0.8, slope); p[o + 6] = 0; p[o + 7] = Math.cos(tilt); p[o + 8] = Math.sin(tilt); rig.set(p); return low("foot", side); };
    if (short) {
      solve(0.4, 1.75, (x) => { flat(x); aim(o + 3, wide[n]! * 1.4, -1.05); p[o + 7] = 0.7; p[o + 8] = -0.7; rig.set(p); return seat + 0.002 - low("foot", side); });
      return;
    }
    const start = n ? -0.06 : 0.08;
    if (flat(start) < floor + 0.004) solve(start, 1.25, (x) => floor + 0.002 - flat(x));
    else if (!s.fits) { flat(0.05 + n * 0.09); aim(o + 3, wide[n]! * 0.8, slope + 0.35); p[o + 7] = 0.9; p[o + 8] = 0.42; }
    rig.set(p);
    sole = Math.min(sole, low("foot", side) - seat);
  });
  const calf = Math.min(low("calf", 1, 2), low("calf", 2, 2)), over = s.front + 0.006 - calf;
  const z = s.fits || short ? rest() : s.back ? Math.max(over, rest()) : over;
  if (s.board !== undefined) {
    // hands lie on the table
    const y = seat + s.board + 0.004;
    SIDES.forEach(([, side], n) => {
      const o = n ? LIMB.R : LIMB.L, k = n ? -1 : 1;
      const arm = (x: number) => {
        const put = (at: number, v: number[]) => { const [a, b, e] = v as [number, number, number]; p[o + at] = a * k; p[o + at + 1] = b * Math.cos(tilt) + e * Math.sin(tilt) * -1; p[o + at + 2] = b * Math.sin(tilt) + e * Math.cos(tilt); };
        const up = Math.max(0, x - 0.5);
        put(0, [0.4 + up * 0.5, -0.86 + up * 1.1, 0.4 + x * 0.35]); put(3, [-0.34, -0.45 + x * 1.1, 0.85]); put(6, [-0.24, -0.06, 0.96]); put(9, [0.05, -0.99, -0.05]);
        p[o + 12] = n ? 0.3 : 0.24;
        rig.set(p);
        return y - low("hand", side);
      };
      solve(0, 1.1, arm);
    });
  }
  return { z, y: -seat - 0.005 - H * 0.004, front: z + calf - 0.008, sole };
}
