import * as THREE from "three";
import type { Child } from "./child";

/**
 * A pose is written the way you would describe one: which way each part of a limb points, seen from the child's own
 * body (x to their left, y to the top of the head, z out of the chest). Numbers are kept in one flat list so that a
 * body can move from any pose to any other like something with weight.
 */
export interface Limb {
  a: V; // upper arm or thigh
  b: V; // forearm or shin
  c: V; // hand or foot
  n: V; // the way the palm faces, or the top of the foot
  curl?: number; // fingers: 0 open, 1 a fist
}
export type V = [number, number, number];
export interface Pose {
  at: V; // where the hips are, in the child's heights
  turn: V; // how the whole body is turned: pitch, yaw, roll
  spine: V; // bend forward, turn left, lean left
  head: V;
  L: Limb; // left arm
  R: Limb;
  l: Limb; // left leg
  r: Limb;
}

const flip = (v: V): V => [-v[0], v[1], v[2]];
export const mirror = (m: Limb): Limb => ({ a: flip(m.a), b: flip(m.b), c: flip(m.c), n: flip(m.n), curl: m.curl });

export const SIZE = 12 + 4 * 13;
export function flat(p: Pose): Float32Array {
  const o = new Float32Array(SIZE);
  o.set([...p.at, ...p.turn, ...p.spine, ...p.head]);
  [p.L, p.R, p.l, p.r].forEach((m, i) => o.set([...m.a, ...m.b, ...m.c, ...m.n, m.curl ?? 0.25], 12 + i * 13));
  return o;
}
export const LIMB = { L: 12, R: 25, l: 38, r: 51 } as const;

interface Chain {
  up: THREE.Bone; low: THREE.Bone; end: THREE.Bone; toe?: THREE.Bone; collar?: THREE.Bone;
  u0: THREE.Vector3; l0: THREE.Vector3; h0: THREE.Vector3; e0: THREE.Vector3; n0: THREE.Vector3;
  fingers: { bone: THREE.Bone; axis: THREE.Vector3; k: number; more: number; in?: THREE.Quaternion }[];
  pole: THREE.Vector3;
  B0u: THREE.Matrix4; B0l: THREE.Matrix4; B0e: THREE.Matrix4;
}

const M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
/** Axes built from a direction and something roughly across it. */
function basis(dir: THREE.Vector3, across: THREE.Vector3, out: THREE.Matrix4) {
  Y.copy(dir).normalize();
  X.copy(across).addScaledVector(Y, -across.dot(Y));
  if (X.lengthSq() < 1e-8) X.set(1, 0, 0).addScaledVector(Y, -Y.x);
  X.normalize();
  Z.crossVectors(X, Y);
  return out.makeBasis(X, Y, Z);
}

export class Rig {
  private chains: Record<"L" | "R" | "l" | "r", Chain>;
  private hips: THREE.Bone;
  private hipRest: THREE.Vector3;
  private q = new THREE.Quaternion();
  constructor(public child: Child) {
    const b = child.bones;
    this.hips = b.pelvis!;
    child.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(child.root.matrixWorld).invert();
    const pos = (n: string) => b[n]!.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    this.hipRest = b.pelvis!.position.clone();
    const make = (s: "l" | "r", arm: boolean): Chain => {
      const N = arm ? [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`, `middle_01_${s}`] : [`thigh_${s}`, `calf_${s}`, `foot_${s}`, `ball_${s}`];
      const [a, c, e, t] = N.map(pos) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const u0 = c.clone().sub(a).normalize(), l0 = e.clone().sub(c).normalize(), e0 = t.clone().sub(e).normalize();
      const flex = new THREE.Vector3(0, 0, arm ? 1 : -1);
      const h0 = u0.clone().cross(flex).normalize();
      let n0: THREE.Vector3;
      const fingers: Chain["fingers"] = [];
      if (arm) {
        const across = pos(`index_01_${s}`).sub(pos(`pinky_01_${s}`)).normalize();
        n0 = across.clone().cross(e0).normalize().multiplyScalar(s === "l" ? -1 : 1);
        for (const f of ["index", "middle", "ring", "pinky"])
          for (const j of [1, 2, 3]) {
            const p = pos(`${f}_0${j}_${s}`);
            const q = j < 3 ? pos(`${f}_0${j + 1}_${s}`) : null;
            const dir = q ? q.sub(p).normalize() : e0;
            fingers.push({ bone: b[`${f}_0${j}_${s}`]!, axis: dir.clone().cross(n0).normalize(), k: j === 1 ? 1.15 : j === 2 ? 1.6 : 1, more: { index: -0.1, middle: 0, ring: 0.08, pinky: 0.16 }[f]! });
          }
        for (const j of [1, 2, 3]) {
          const p = pos(`thumb_0${j}_${s}`);
          const dir = j < 3 ? pos(`thumb_0${j + 1}_${s}`).sub(p).normalize() : e0;
          const to = n0.clone().multiplyScalar(0.7).addScaledVector(across, -0.7);
          fingers.push({ bone: b[`thumb_0${j}_${s}`]!, axis: dir.clone().cross(to).normalize(), k: j === 1 ? 0.35 : 0.6, more: 0.3, in: j < 3 ? new THREE.Quaternion().setFromAxisAngle(dir.clone().cross(e0).normalize(), j === 1 ? 0.42 : 0.16) : undefined });
        }
      } else n0 = new THREE.Vector3(0, 1, 0);
      n0.addScaledVector(e0, -n0.dot(e0)).normalize();
      return {
        up: b[N[0]!]!, low: b[N[1]!]!, end: b[N[2]!]!, toe: arm ? undefined : b[N[3]!], collar: arm ? (b[N[0]!]!.parent as THREE.Bone) : undefined, u0, l0, h0, e0, n0, fingers,
        pole: arm ? new THREE.Vector3(s === "l" ? 0.3 : -0.3, -0.4, 0) : new THREE.Vector3(),
        B0u: basis(u0, h0, new THREE.Matrix4()).transpose(),
        B0l: basis(l0, h0, new THREE.Matrix4()).transpose(),
        B0e: basis(e0, n0, new THREE.Matrix4()).transpose(),
      };
    };
    this.chains = { L: make("l", true), R: make("r", true), l: make("l", false), r: make("r", false) };
  }

  /** Puts the body in a pose. */
  set(p: Float32Array) {
    const b = this.child.bones, h = this.child.size.height;
    const e = new THREE.Euler();
    this.hips.position.set(p[0]! * h, p[1]! * h, p[2]! * h);
    this.hips.quaternion.setFromEuler(e.set(p[3]!, p[4]!, p[5]!, "YXZ"));
    for (const [n, k] of [["spine_01", 0.3], ["spine_02", 0.35], ["spine_03", 0.35]] as const) b[n]!.quaternion.setFromEuler(e.set(p[6]! * k, p[7]! * k, -p[8]! * k, "YXZ"));
    b.neck_01!.quaternion.setFromEuler(e.set(p[9]! * 0.4, p[10]! * 0.4, -p[11]! * 0.4, "YXZ"));
    b.head!.quaternion.setFromEuler(e.set(p[9]! * 0.6, p[10]! * 0.6, -p[11]! * 0.6, "YXZ"));
    for (const k of ["L", "R", "l", "r"] as const) this.limb(this.chains[k], p, LIMB[k]);
    this.child.crease();
  }

  private limb(c: Chain, p: Float32Array, o: number) {
    const u = new THREE.Vector3(p[o], p[o + 1], p[o + 2]).normalize();
    const l = new THREE.Vector3(p[o + 3], p[o + 4], p[o + 5]).normalize();
    const d = new THREE.Vector3(p[o + 6], p[o + 7], p[o + 8]).normalize();
    const n = new THREE.Vector3(p[o + 9], p[o + 10], p[o + 11]).normalize();
    // the hinge of the elbow or knee; a straight limb keeps the turn it has at rest
    const straight = new THREE.Quaternion().setFromUnitVectors(c.u0, u);
    const hinge = new THREE.Vector3().crossVectors(u, l);
    hinge.addScaledVector(c.h0.clone().applyQuaternion(straight), 0.08 * (1 - Math.min(1, hinge.length() * 1.5)) + 0.002);
    const Ru = basis(u, hinge, M).multiply(c.B0u);
    const qu = new THREE.Quaternion().setFromRotationMatrix(Ru);
    const Rl = basis(l, hinge, M2).multiply(c.B0l);
    const ql = new THREE.Quaternion().setFromRotationMatrix(Rl);
    const Re = basis(d, n, M).multiply(c.B0e);
    const qe = new THREE.Quaternion().setFromRotationMatrix(Re);
    // the forearm turns with the hand, as two real bones do
    const rel = ql.clone().invert().multiply(qe);
    const tw = rel.x * c.l0.x + rel.y * c.l0.y + rel.z * c.l0.z;
    const tq = new THREE.Quaternion(c.l0.x * tw, c.l0.y * tw, c.l0.z * tw, rel.w).normalize();
    if (tq.w < 0) tq.set(-tq.x, -tq.y, -tq.z, -tq.w);
    ql.multiply(new THREE.Quaternion().slerp(tq, c.fingers.length ? 0.55 : 0.2));
    c.up.quaternion.copy(qu);
    if (c.collar) {
      // the collar bone and shoulder blade follow a raised arm
      const full = new THREE.Quaternion().setFromUnitVectors(c.u0, u);
      const up = Math.max(0, Math.min(1, (u.y - c.u0.y) * 0.75));
      // and the shoulders of older children drop with a hanging arm, so that they slope
      const drop = Math.max(0, Math.min(1, (c.u0.y - u.y) * 3)) * Math.max(0, Math.min(1, (this.child.age - 6) / 5));
      const k = new THREE.Quaternion().slerp(full, 0.3 * up + 0.42 * drop);
      c.collar.quaternion.copy(k);
      c.up.quaternion.premultiply(k.clone().invert());
    }
    c.low.quaternion.copy(this.q.copy(qu).invert()).multiply(ql);
    c.end.quaternion.copy(this.q.copy(ql).invert()).multiply(qe);
    const curl = p[o + 12]!;
    // a hand at rest curls more towards the little finger
    for (const f of c.fingers) f.bone.quaternion.setFromAxisAngle(f.axis, (curl + f.more * (1 - Math.min(1, Math.abs(curl)))) * f.k);
    // and an older child's thumb lies along the hand unless it holds something
    const rest = Math.max(0, Math.min(1, (this.child.age - 9) / 2)) * (1 - THREE.MathUtils.smoothstep(curl, 0.45, 0.65));
    if (rest) for (const f of c.fingers) if (f.in) f.bone.quaternion.premultiply(this.q.identity().slerp(f.in, rest));
  }

  /** Where a bone is, in the world. */
  where(n: string, out = new THREE.Vector3()) {
    return this.child.bones[n]!.getWorldPosition(out);
  }
  get rise() { return this.hipRest.y / this.child.size.height; }
}

/** Moves a list of numbers towards a target as something with weight would. */
export class Spring {
  v: Float32Array;
  constructor(public x: Float32Array, public k = 40, public damp = 0.9) {
    this.v = new Float32Array(x.length);
  }
  step(to: Float32Array, dt: number, k = this.k) {
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / n, c = 2 * Math.sqrt(k) * this.damp;
    for (let s = 0; s < n; s++)
      for (let i = 0; i < to.length; i++) {
        this.v[i]! += ((to[i]! - this.x[i]!) * k - this.v[i]! * c) * h;
        this.x[i]! += this.v[i]! * h;
      }
  }
  jump(to: Float32Array) {
    this.x.set(to);
    this.v.fill(0);
  }
}
