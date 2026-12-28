import * as THREE from "three";
import { Child, kit } from "./child";
import { sew, type Cut } from "./cloth";
import { even, bones, facing, fine, middle, MODEL, type Fine } from "./drape";
import { flat, Rig } from "./pose";
import { OLDER } from "./poses";
import { parse } from "./shape";

/** Lets each teenage garment fall on a body, standing and sitting, as cloth does. Runs while the game is built, never in it. */
const base = { loose: 0.009, color: "#888888" };
export const PATTERNS: (Cut & { more: { arm: number; leg: number; trunk: number }; bend: number })[] = [
  { ...base, neck: 1.05, low: 0, arm: 1.93, leg: 0.2, folds: 0.007, band: true, over: 1, loose: 0.02, more: { arm: 1.1, leg: 1, trunk: 1.025 }, bend: 0.08 },
  { ...base, neck: 1.05, low: -0.05, arm: 0.86, leg: 0.3, folds: 0.0055, over: 1, loose: 0.018, more: { arm: 1.02, leg: 1, trunk: 1.01 }, bend: 0.05 },
  { ...base, neck: 0.4, arm: 0, leg: 1.97, folds: 0.0045, loose: 0.012, more: { arm: 1, leg: 0.985, trunk: 1 }, bend: 0.22 },
];

class Grid {
  head: Int32Array; next: Int32Array; m = 32768;
  constructor(public cell: number, n: number) { this.head = new Int32Array(this.m); this.next = new Int32Array(n); }
  key(x: number, y: number, z: number) { return ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) % this.m; }
  fill(p: Float32Array, n: number) {
    this.head.fill(-1);
    for (let i = 0; i < n; i++) { const k = this.key(Math.floor(p[i * 3]! / this.cell), Math.floor(p[i * 3 + 1]! / this.cell), Math.floor(p[i * 3 + 2]! / this.cell)); this.next[i] = this.head[k]!; this.head[k] = i; }
  }
  near(x: number, y: number, z: number, on: (j: number) => void) {
    const X = Math.floor(x / this.cell), Y = Math.floor(y / this.cell), Z = Math.floor(z / this.cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (let j = this.head[this.key(X + a, Y + b, Z + c)]!; j >= 0; j = this.next[j]!) on(j);
  }
}

export interface Baked { points: number; tris: number[]; sets: Float32Array[]; tall: number; f: Fine; posed: Float32Array[] }

export function bake(file: ArrayBuffer, log: (s: string) => void = () => {}, only?: number[], quick = 1): Baked[] {
  const K = kit(parse(file)), s = K.tights;
  const child = new Child(K, 15, { genes: MODEL, melanin: 0.2, iris: "#654321", iris2: "#543210", hair: "#332211" });
  const rig = new Rig(child), names = Object.keys(child.bones), pelvis = child.bones.pelvis!, home = pelvis.position.clone();
  const goals = (["stand", "chair"] as const).map((n) => { rig.set(flat(OLDER[n]!())); return names.map((b) => child.bones[b]!.quaternion.clone()); });
  pelvis.position.copy(home);
  const inv = child.skeleton.boneInverses, mats = inv.map(() => new THREE.Matrix4()), I = new THREE.Quaternion();
  const place = (goal: THREE.Quaternion[], t: number) => {
    names.forEach((b, i) => child.bones[b]!.quaternion.copy(I).slerp(goal[i]!, t));
    pelvis.position.copy(home);
    child.root.updateMatrixWorld(true);
    child.skeleton.bones.forEach((b, i) => mats[i]!.multiplyMatrices(b.matrixWorld, inv[i]!));
  };
  const blend = (si: Uint16Array, sw: Float32Array, i: number, out: THREE.Matrix4) => {
    const e = out.elements; e.fill(0);
    for (let c = 0; c < 4; c++) { const w = sw[i * 4 + c]!, m = mats[si[i * 4 + c]!]!.elements; for (let k = 0; k < 16; k++) e[k]! += m[k]! * w; }
    return out;
  };
  const T = new THREE.Matrix4(), v = new THREE.Vector3();
  const skinned = (p: Float32Array, si: Uint16Array, sw: Float32Array, o: Float32Array) => {
    for (let i = 0; i * 3 < p.length; i++) { v.set(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!).applyMatrix4(blend(si, sw, i, T)); o[i * 3] = v.x; o[i * 3 + 1] = v.y; o[i * 3 + 2] = v.z; }
  };
  const all: Fine = { n: s.n, a: Uint32Array.from({ length: s.n }, (_, i) => i), b: Uint32Array.from({ length: s.n }, (_, i) => i), index: Uint32Array.from(s.index, (r) => s.of[r]!) };
  const [bi, bw] = bones(K, s, all);

  // cloth is stretched across the hollows of a body, it never follows them: fill them first
  const near: number[][] = Array.from({ length: s.n }, () => []);
  for (let q = 0; q < all.index.length; q += 3) for (let k = 0; k < 3; k++) near[all.index[q + k]!]!.push(all.index[q + ((k + 1) % 3)]!);
  const S0 = THREE.MathUtils.smoothstep;
  const filled = (p: Float32Array, much: (i: number) => number, rounds: number, inward = 0.06) => {
    let x = p.slice();
    const w = Float32Array.from({ length: s.n }, (_, i) => much(i));
    let N = facing(s.n, all.index, x);
    for (let r = 0; r < rounds; r++) {
      const y = x.slice();
      if (r % 10 === 9) N = facing(s.n, all.index, x);
      for (let i = 0; i < s.n; i++) {
        if (!w[i]) continue;
        const l = near[i]!, m = [0, 0, 0];
        for (const j of l) for (let k = 0; k < 3; k++) m[k]! += x[j * 3 + k]! / l.length;
        const g = m.reduce((a, q, k) => a + (q - x[i * 3 + k]!) * N[i * 3 + k]!, 0), k0 = w[i]! * (g > 0 ? 1 : inward);
        for (let k = 0; k < 3; k++) y[i * 3 + k] = x[i * 3 + k]! + (m[k]! - x[i * 3 + k]!) * k0;
      }
      x = y;
    }
    // never inside the body itself: where it would be, the whole neighbourhood is lifted, so nothing shows through
    const M = facing(s.n, all.index, x);
    let lift = new Float32Array(s.n);
    for (let i = 0; i < s.n; i++) { let g = 0; for (let k = 0; k < 3; k++) g += (p[i * 3 + k]! - x[i * 3 + k]!) * M[i * 3 + k]!; if (w[i]) lift[i] = Math.max(0, g); }
    for (let r = 0; r < 14; r++) lift = lift.map((q, i) => near[i]!.reduce((a, j) => Math.max(a, lift[j]!), q));
    for (let r = 0; r < 40; r++) lift = lift.map((q, i) => (near[i]!.length ? (q + near[i]!.reduce((a, j) => a + lift[j]!, 0) / near[i]!.length) / 2 : q));
    for (let i = 0; i < s.n; i++) for (let k = 0; k < 3; k++) x[i * 3 + k]! += M[i * 3 + k]! * lift[i]! * w[i]!;
    return x;
  };
  const { p: bare, coord: where } = sew(K, child.rest, PATTERNS[2]!);
  const hips = filled(bare, (i) => (where[i * 4 + 1]! >= 0 || where[i * 4 + 2]! > 0.7 ? 0 : (1 - S0(where[i * 4 + 2]!, 0.1, 0.7)) * S0(where[i * 4]!, -0.5, -0.3) * (1 - S0(where[i * 4]!, 0.4, 0.6))), 260);
  const trunk = filled(hips, (i) => (where[i * 4 + 1]! >= 0.6 ? 0 : (1 - S0(where[i * 4 + 1]!, 0.05, 0.6)) * S0(where[i * 4]!, -0.3, -0.1) * (1 - S0(where[i * 4]!, 0.86, 0.96))), 300, 0.04);
  // tops lie over the trousers, not on the skin
  const under = sew(K, child.rest, PATTERNS[2]!, hips).out, over = trunk.slice();
  for (let i = 0; i < s.n; i++) if (where[i * 4 + 1]! < 0 && where[i * 4]! < 0.3 && where[i * 4 + 2]! < 1 && Math.hypot(under[i * 3]!, under[i * 3 + 2]!) > Math.hypot(trunk[i * 3]!, trunk[i * 3 + 2]!)) for (let k = 0; k < 3; k++) over[i * 3 + k] = under[i * 3 + k]!;
  return PATTERNS.filter((_, i) => !only || only.includes(i)).map((c) => {
    const top = c.low !== undefined, skin = top ? over : hips, w = sew(K, child.rest, c, skin), f = fine(s, w.keep), n = f.n;
    const [si, sw] = bones(K, s, f), skin0 = middle(f, w.p, 3), at = middle(f, w.coord, 4), pat = middle(f, w.out, 3);
    // one side of the body to a point only
    for (let i = 0; i < n; i++) for (const k of [1, 2]) if ((w.coord[f.a[i]! * 4 + k]! < -0.5) !== (w.coord[f.b[i]! * 4 + k]! < -0.5)) at[i * 4 + k] = Math.max(0, w.coord[f.a[i]! * 4 + k]!, w.coord[f.b[i]! * 4 + k]!);
    const rn0 = facing(s.n, all.index, skin);
    // sides, and pairs of points across a side, which keep the cloth from folding sharply
    const e: number[] = [], el: number[] = [], h: number[] = [], hl: number[] = [];
    const open = new Map<number, number>();
    const dir = (i: number) => {
      const j = at[i * 4 + 1]! > 0 ? w.arm : at[i * 4 + 2]! > 0.05 ? w.leg : null, q = at[i * 4 + (j === w.arm ? 1 : 2)]! < 1 ? 0 : 1;
      if (!j) return v.set(0, 1, 0);
      v.set(j[q + 1]!.x - j[q]!.x, j[q + 1]!.y - j[q]!.y, j[q + 1]!.z - j[q]!.z).normalize();
      if (pat[i * 3]! < 0) v.x *= -1;
      return v;
    };
    const long = (i: number, j: number) => {
      const x = pat[j * 3]! - pat[i * 3]!, y = pat[j * 3 + 1]! - pat[i * 3 + 1]!, z = pat[j * 3 + 2]! - pat[i * 3 + 2]!, a = at[i * 4 + 1]!, l = at[i * 4 + 2]!, u = at[i * 4]!;
      const S = THREE.MathUtils.smoothstep;
      let k = 1;
      if (a > 0) k = 1 + (c.more.arm - 1) * S(a, 0.3, 0.8) * (c.arm > 1.5 ? 1 - S(a, 1.82, 1.9) : 1);
      else if (!top) k = 1 + (c.more.leg - 1) * S(l, 0.35, 0.9) * (0.7 + 0.6 * S(l, 1, 1.6));
      else k = 1 + (c.more.trunk - 1) * (1 - S(u, 0.45, 0.75)) * S(u, c.low!, c.low! + 0.1);
      const d = dir(i), ax = x * d.x + y * d.y + z * d.z;
      let round = 1;
      if (c.band && a < 0) round = 1 - 0.1 * (1 - S(u - c.low!, 0.08, 0.12));
      return Math.sqrt(Math.max(1e-10, (x * x + y * y + z * z - ax * ax) * round * round + ax * ax * k * k));
    };
    for (let t = 0; t < f.index.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const i = f.index[t + k]!, j = f.index[t + ((k + 1) % 3)]!, o = f.index[t + ((k + 2) % 3)]!, key = i < j ? i * 65536 + j : j * 65536 + i;
        const was = open.get(key);
        if (was === undefined) { open.set(key, o); e.push(i, j); el.push((long(i, j) + long(j, i)) / 2); }
        else if (was !== o && was >= 0) { open.set(key, -1); h.push(was, o); hl.push((long(was, o) + long(o, was)) / 2); }
      }
    // what is sewn tight or held stays with the body
    const pin = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = at[i * 4]!, a = at[i * 4 + 1]!, l = at[i * 4 + 2]!, S = THREE.MathUtils.smoothstep;
      if (top) { pin[i] = a < 0.3 ? S(u, c.neck - 0.14, c.neck - 0.05) : 0; if (c.arm > 1.5 && a > 1.8) pin[i] = 0.04 * S(a, 1.84, 1.9); if (c.band && a < 0) pin[i] = Math.max(pin[i]!, 0.03 * (1 - S(u - c.low!, 0.05, 0.1))); }
      else if (l < 0.3) pin[i] = S(u, 0.12, 0.2);
    }
    // a sleeve and the side of the body may overlap in a tight armpit: pushing them apart there would only knot the cloth
    const part = Uint8Array.from({ length: n }, (_, i) => (at[i * 4 + 1]! > 0.3 ? (pat[i * 3]! > 0 ? 1 : 2) : at[i * 4 + 2]! > 0.15 ? (pat[i * 3]! > 0 ? 3 : 4) : 0));
    const E = Uint32Array.from(e), EL = Float32Array.from(el), H = Uint32Array.from(h), HL = Float32Array.from(hl);
    const sets: Float32Array[] = [], posed: Float32Array[] = [];
    goals.forEach((goal, which) => {
      const x = pat.slice(), old = pat.slice(), vel = new Float32Array(n * 3), held = new Float32Array(n * 3);
      const body = skin.slice(), was = skin.slice(), next = skin.slice(), nor = new Float32Array(s.n * 3), grid = new Grid(0.03, s.n), self = new Grid(0.008, n), close = new Int32Array(n * 5), share = new Float32Array(n * 5);
      const FR = Math.round(150 * quick), MOVE = Math.round(80 * quick), SUB = 14, dt = 1 / 60 / SUB;
      for (let fr = 1; fr <= FR; fr++) {
        const t = Math.min(1, fr / MOVE);
        was.set(next);
        place(goal, t * t * (3 - 2 * t));
        skinned(skin, bi, bw, next);
        skinned(pat, si, sw, held);
        nor.set(facing(s.n, all.index, next));
        grid.fill(next, s.n);
        for (let i = 0; i < n; i++) {
          const X = x[i * 3]!, Y = x[i * 3 + 1]!, Z = x[i * 3 + 2]!, o = i * 5, D = [1e9, 1e9, 1e9, 1e9];
          let best2 = 1e9, b2 = -1;
          for (let q = 0; q < 5; q++) close[o + q] = -1;
          grid.near(X, Y, Z, (j) => {
            const d = (next[j * 3]! - X) ** 2 + (next[j * 3 + 1]! - Y) ** 2 + (next[j * 3 + 2]! - Z) ** 2;
const a = f.a[i]! * 3, own = (skin[j * 3]! - pat[i * 3]!) ** 2 + (skin[j * 3 + 1]! - pat[i * 3 + 1]!) ** 2 + (skin[j * 3 + 2]! - pat[i * 3 + 2]!) ** 2 < 0.0064 && rn0[j * 3]! * rn0[a]! + rn0[j * 3 + 1]! * rn0[a + 1]! + rn0[j * 3 + 2]! * rn0[a + 2]! > 0.1;
            if (!own) { if (d < best2) (best2 = d), (b2 = j); return; }
            let q = 3;
            if (d >= D[q]! || close[o] === j || close[o + 1] === j || close[o + 2] === j) return;
            for (; q > 0 && d < D[q - 1]!; q--) (D[q] = D[q - 1]!), (close[o + q] = close[o + q - 1]!);
            (D[q] = d), (close[o + q] = j);
          });
          close[o + 4] = b2;
          let sum = 0;
          for (let q = 0; q < 4; q++) sum += share[o + q] = close[o + q]! < 0 ? 0 : 1 / (D[q]! + 1e-5);
          for (let q = 0; q < 4; q++) share[o + q]! /= sum || 1;
        }
        const calm = fr > FR * 0.75 ? 0.9 : 0.99;
        for (let q = 1; q <= SUB; q++) {
          for (let i = 0; i < s.n * 3; i++) body[i] = was[i]! + ((next[i]! - was[i]!) * q) / SUB;
          for (let i = 0; i < n * 3; i += 3) {
            old[i] = x[i]!; old[i + 1] = x[i + 1]!; old[i + 2] = x[i + 2]!;
            vel[i + 1]! -= 9.8 * dt;
            x[i]! += vel[i]! * dt; x[i + 1]! += vel[i + 1]! * dt; x[i + 2]! += vel[i + 2]! * dt;
          }
          for (let k = 0; k < EL.length; k++) {
            const i = E[k * 2]! * 3, j = E[k * 2 + 1]! * 3, dx = x[j]! - x[i]!, dy = x[j + 1]! - x[i + 1]!, dz = x[j + 2]! - x[i + 2]!, l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
            const m = ((l - EL[k]!) / l) * (l > EL[k]! ? 0.5 : 0.3);
            x[i]! += dx * m; x[i + 1]! += dy * m; x[i + 2]! += dz * m; x[j]! -= dx * m; x[j + 1]! -= dy * m; x[j + 2]! -= dz * m;
          }
          for (let k = 0; k < HL.length; k++) {
            const i = H[k * 2]! * 3, j = H[k * 2 + 1]! * 3, dx = x[j]! - x[i]!, dy = x[j + 1]! - x[i + 1]!, dz = x[j + 2]! - x[i + 2]!, l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
            if (l > HL[k]!) continue;
            const m = ((l - HL[k]!) / l) * c.bend;
            x[i]! += dx * m; x[i + 1]! += dy * m; x[i + 2]! += dz * m; x[j]! -= dx * m; x[j + 1]! -= dy * m; x[j + 2]! -= dz * m;
          }
          if (q % 4 === 0) {
            self.fill(x, n);
            const D = 0.0045;
            for (let i = 0; i < n; i++)
              self.near(x[i * 3]!, x[i * 3 + 1]!, x[i * 3 + 2]!, (j) => {
                if (j <= i) return;
                const dx = x[j * 3]! - x[i * 3]!, dy = x[j * 3 + 1]! - x[i * 3 + 1]!, dz = x[j * 3 + 2]! - x[i * 3 + 2]!, d2 = dx * dx + dy * dy + dz * dz;
                if (d2 > D * D || d2 < 1e-12 || part[i] !== part[j]) return;
                if ((pat[j * 3]! - pat[i * 3]!) ** 2 + (pat[j * 3 + 1]! - pat[i * 3 + 1]!) ** 2 + (pat[j * 3 + 2]! - pat[i * 3 + 2]!) ** 2 < 0.012 ** 2) return;
                const l = Math.sqrt(d2), m = ((l - D) / l) * 0.5;
                x[i * 3]! += dx * m; x[i * 3 + 1]! += dy * m; x[i * 3 + 2]! += dz * m; x[j * 3]! -= dx * m; x[j * 3 + 1]! -= dy * m; x[j * 3 + 2]! -= dz * m;
                old[i * 3]! += dx * m; old[i * 3 + 1]! += dy * m; old[i * 3 + 2]! += dz * m; old[j * 3]! -= dx * m; old[j * 3 + 1]! -= dy * m; old[j * 3 + 2]! -= dz * m;
              });
          }
          const thin = 0.0025 + (c.over ?? 0) * 0.0035;
          for (let i = 0; i < n; i++) {
            const I3 = i * 3, thick = !top && at[i * 4 + 2]! > 1.5 ? 0.007 : !top && which && at[i * 4 + 2]! > 0.7 && at[i * 4 + 2]! < 1.3 ? 0.014 : top && at[i * 4]! < 0.25 && at[i * 4 + 1]! < 0 ? thin + 0.006 : thin; // there is a sock inside
            if (pin[i]! > 0) for (let k = 0; k < 3; k++) x[I3 + k]! += (held[I3 + k]! - x[I3 + k]!) * pin[i]!;
            for (let z = 0; z < 2; z++) {
              const o = i * 5;
              let nx = 0, ny = 0, nz = 0, g = -thick, mx = 0, my = 0, mz = 0;
              if (close[z ? o + 4 : o]! < 0) continue;
              for (let r = z ? 4 : 0; r < (z ? 5 : 4); r++) {
                const b = close[o + r]! * 3, W = z ? 1 : share[o + r]!;
                if (b < 0) continue;
                const p = nor[b]!, r1 = nor[b + 1]!, r2 = nor[b + 2]!;
                g += W * ((x[I3]! - body[b]!) * p + (x[I3 + 1]! - body[b + 1]!) * r1 + (x[I3 + 2]! - body[b + 2]!) * r2);
                nx += p * W; ny += r1 * W; nz += r2 * W;
                mx += (next[b]! - was[b]!) * W; my += (next[b + 1]! - was[b + 1]!) * W; mz += (next[b + 2]! - was[b + 2]!) * W;
              }
              if (g > 0 || g < (z ? -0.012 : -0.06)) continue;
              const nl = Math.hypot(nx, ny, nz) || 1;
              nx /= nl; ny /= nl; nz /= nl;
              const gs = g * (z ? 0.25 : 1);
              x[I3]! -= nx * gs; x[I3 + 1]! -= ny * gs; x[I3 + 2]! -= nz * gs;
              old[I3]! -= nx * gs * 0.9; old[I3 + 1]! -= ny * gs * 0.9; old[I3 + 2]! -= nz * gs * 0.9;
              if (z) continue;
              // it rubs on the skin
              const rx = x[I3]! - old[I3]! - mx / SUB, ry = x[I3 + 1]! - old[I3 + 1]! - my / SUB, rz = x[I3 + 2]! - old[I3 + 2]! - mz / SUB, rn = rx * nx + ry * ny + rz * nz;
              const tx = rx - rn * nx, ty = ry - rn * ny, tz = rz - rn * nz, tl = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1e-12, m = Math.min(1, (0.45 * -g) / tl);
              x[I3]! -= tx * m; x[I3 + 1]! -= ty * m; x[I3 + 2]! -= tz * m;
            }
          }
          for (let i = 0; i < n * 3; i++) { let k = ((x[i]! - old[i]!) / dt) * calm; k = Math.max(-1.5, Math.min(1.5, k)); vel[i] = k; }
        }
      }
      // the last small bumps are ironed out
      const S = THREE.MathUtils.smoothstep;
      const rough = new Float32Array(n), hem = Float32Array.from({ length: n }, (_, i) => Math.max(S(at[i * 4 + 1]!, c.arm - 0.12, c.arm), at[i * 4 + 1]! < 0 && c.low !== undefined ? 1 - S(at[i * 4]!, c.low, c.low + 0.05) : 0, S(at[i * 4 + 2]!, c.leg - (top ? 0.12 : 0.3), c.leg)));
      for (let k = 0; k < EL.length; k++) { const i = E[k * 2]! * 3, j = E[k * 2 + 1]! * 3, q = 1 - S(Math.hypot(x[i]! - x[j]!, x[i + 1]! - x[j + 1]!, x[i + 2]! - x[j + 2]!) / EL[k]!, 0.4, 0.75); rough[i / 3] = Math.max(rough[i / 3]!, q); rough[j / 3] = Math.max(rough[j / 3]!, q); }
      const count = new Float32Array(n), edge = new Uint8Array(n);
      for (let q = 0; q < E.length; q++) count[E[q]!]!++;
      for (const [key, o] of open) if (o >= 0) edge[Math.floor(key / 65536)] = edge[key % 65536] = 1;
      for (const k of [0.6, -0.63, 0.6, -0.63, 0.6, -0.63, 0.4]) {
        const m = new Float32Array(n * 3), N = facing(n, f.index, x);
        for (let q = 0; q < EL.length; q++) { const i = E[q * 2]!, j = E[q * 2 + 1]!; for (let z = 0; z < 3; z++) (m[i * 3 + z]! += x[j * 3 + z]!), (m[j * 3 + z]! += x[i * 3 + z]!); }
        for (let i = 0; i < n; i++) {
          if (edge[i]) continue;
          let g = 0;
          for (let z = 0; z < 3; z++) g += (m[i * 3 + z]! / count[i]! - x[i * 3 + z]!) * N[i * 3 + z]!;
          for (let z = 0; z < 3; z++) x[i * 3 + z]! += N[i * 3 + z]! * g * k;
        }
      }
      // the pattern without its flat facets, or ironing would press them into the cloth
      const flat2 = even(n, f.index, pat, 3);
      // back to the resting body, so that any body can wear it in any pose
      const o = new Float32Array(n * 3), M = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { v.set(x[i * 3]!, x[i * 3 + 1]!, x[i * 3 + 2]!).applyMatrix4(M.copy(blend(si, sw, i, T)).invert()); o[i * 3] = v.x - flat2[i * 3]!; o[i * 3 + 1] = v.y - flat2[i * 3 + 1]!; o[i * 3 + 2] = v.z - flat2[i * 3 + 2]!; }
      if (!top) for (let i = 0; i < n; i++) rough[i] = Math.max(rough[i]!, (1 - S(at[i * 4 + 2]!, 0.25, 0.5)) * (1 - S(at[i * 4]!, 0.12, 0.25)));
      // tops fall straight over the front of the body
      const chest = Float32Array.from({ length: n }, (_, i) => (top && pat[i * 3 + 2]! > w.at[2]! ? S(at[i * 4]!, 0.42, 0.55) * (1 - S(at[i * 4]!, 0.85, 0.95)) * (1 - S(at[i * 4 + 1]!, 0, 0.2)) : 0));
      const knee = Float32Array.from({ length: n }, (_, i) => { const l = at[i * 4 + 2]!; return which && !top ? S(l, 0.62, 0.85) * (1 - S(l, 1.1, 1.35)) : 0; });
      // hems and crumpled spots are ironed against the pattern, so that a straight hem stays straight
      for (let r = 0; r < 70; r++) {
        const m = new Float32Array(n * 3);
        for (let q = 0; q < EL.length; q++) { const i = E[q * 2]!, j = E[q * 2 + 1]!; for (let z = 0; z < 3; z++) { m[i * 3 + z]! += o[j * 3 + z]!; m[j * 3 + z]! += o[i * 3 + z]!; } }
        for (let i = 0; i < n; i++) { const k = 0.7 * Math.max(r < 3 ? 0.6 : 0, r < 8 ? rough[i]! : 0, r < 36 ? knee[i]! : 0, r < 50 ? chest[i]! : 0, r < 24 || !top ? hem[i]! : 0); if (k) for (let z = 0; z < 3; z++) o[i * 3 + z]! += (m[i * 3 + z]! / count[i]! - o[i * 3 + z]!) * k; }
      }
      for (let i = 0; i < n * 3; i++) o[i]! += flat2[i]! - skin0[i]!;
      let st = 0; for (let k = 0; k < EL.length; k++) st += Math.abs(Math.hypot(x[E[k * 2]! * 3]! - x[E[k * 2 + 1]! * 3]!, x[E[k * 2]! * 3 + 1]! - x[E[k * 2 + 1]! * 3 + 1]!, x[E[k * 2]! * 3 + 2]! - x[E[k * 2 + 1]! * 3 + 2]!) / EL[k]! - 1);
      let mv = 0; for (let i = 0; i < n * 3; i++) mv += Math.abs(vel[i]!);
      log(`garment ${PATTERNS.indexOf(c)} pose ${which}: ${n} points, strain ${(st / EL.length).toFixed(4)}, speed ${(mv / n / 3).toFixed(4)}`);
      sets.push(o); posed.push(x);
    });
    return { points: s.n, tris: w.keep, sets, tall: child.size.height, f, posed };
  });
}

/** The file the game loads: for each garment its triangles, then how far each point is from the body, standing and sitting. */
export function pack(all: Baked[], points = all[0]!.points): Uint8Array {
  const size = 12 + all.reduce((a, g) => a + 12 + g.tris.length * 2 + (g.sets[0]!.length + g.sets[1]!.length) * 2, 0);
  const b = new DataView(new ArrayBuffer(size));
  let o = 0;
  const u32 = (x: number) => (b.setUint32(o, x, true), (o += 4));
  u32(0x50415244), u32(points), u32(all.length);
  for (const g of all) {
    u32(g.tris.length), u32(g.f.n), u32(Math.round(g.tall * 1e6));
    for (const t of g.tris) b.setUint16(o, t, true), (o += 2);
    for (const s of g.sets) for (const x of s) b.setInt16(o, Math.max(-32767, Math.min(32767, Math.round(x * 50000))), true), (o += 2);
  }
  return new Uint8Array(b.buffer);
}
