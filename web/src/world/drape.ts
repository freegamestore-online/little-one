import * as THREE from "three";
import type { Kit } from "./child";
import { shape } from "./shape";
import { run, type Smooth } from "./smooth";

/** Clothes that were let fall on a body, worked out once while the game is built (scripts/bake-cloth.ts) and fitted here to each teenager. */
export interface Fine {
  n: number; // points: those of the coarse shape, then one in the middle of each side
  a: Uint32Array; // the two coarse points each fine point lies between (the same one twice for a coarse point)
  b: Uint32Array;
  index: Uint32Array;
}
export interface Draped {
  tris: Uint16Array;
  sets: Float32Array[]; // how far each point is from the body, standing and sitting, in metres on a body as tall as `tall`
  tall: number;
}

/** Splits the chosen triangles of a shape in four. */
export function fine(s: Smooth, tris: ArrayLike<number>): Fine {
  const id = new Map<number, number>(), a: number[] = [], b: number[] = [], index: number[] = [];
  const pt = (i: number, j: number) => {
    const k = i < j ? i * 65536 + j : j * 65536 + i;
    let v = id.get(k);
    if (v === undefined) id.set(k, (v = a.push(Math.min(i, j)) - 1)), b.push(Math.max(i, j));
    return v;
  };
  for (let q = 0; q < tris.length; q++) {
    const t = tris[q]! * 3, [x, y, z] = [s.of[s.index[t]!]!, s.of[s.index[t + 1]!]!, s.of[s.index[t + 2]!]!];
    const X = pt(x, x), Y = pt(y, y), Z = pt(z, z), xy = pt(x, y), yz = pt(y, z), zx = pt(z, x);
    index.push(X, xy, zx, xy, Y, yz, zx, yz, Z, xy, yz, zx);
  }
  return { n: a.length, a: Uint32Array.from(a), b: Uint32Array.from(b), index: Uint32Array.from(index) };
}

/** A value of the coarse points, at the fine ones. */
export function middle(f: Fine, x: ArrayLike<number>, size: number): Float32Array {
  const o = new Float32Array(f.n * size);
  for (let i = 0; i < f.n; i++) for (let k = 0; k < size; k++) o[i * size + k] = (x[f.a[i]! * size + k]! + x[f.b[i]! * size + k]!) / 2;
  return o;
}

/** Which bones each fine point follows. */
export function bones(kit: Kit, s: Smooth, f: Fine): [Uint16Array, Float32Array] {
  const { d } = kit, si = new Uint16Array(f.n * 4), sw = new Float32Array(f.n * 4), acc = new Float32Array(d.bones.length);
  for (let i = 0; i < f.n; i++) {
    acc.fill(0);
    for (const v of [f.a[i]!, f.b[i]!])
      for (let k = s.start[v]!; k < s.start[v + 1]!; k++) {
        const j = s.from[k]!;
        for (let c = 0; c < 4; c++) acc[d.si[j * 4 + c]!]! += d.sw[j * 4 + c]! * s.w[k]!;
      }
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      let b = 0;
      for (let k = 1; k < acc.length; k++) if (acc[k]! > acc[b]!) b = k;
      si[i * 4 + c] = b;
      sum += sw[i * 4 + c] = acc[b]!;
      acc[b] = 0;
    }
    for (let c = 0; c < 4; c++) sw[i * 4 + c]! /= sum || 1;
  }
  return [si, sw];
}

export function facing(n: number, index: Uint32Array, p: Float32Array): Float32Array {
  const o = new Float32Array(n * 3);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]! * 3, b = index[t + 1]! * 3, c = index[t + 2]! * 3;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [a, b, c]) (o[q]! += x), (o[q + 1]! += y), (o[q + 2]! += z);
  }
  for (let i = 0; i < o.length; i += 3) {
    const l = Math.hypot(o[i]!, o[i + 1]!, o[i + 2]!) || 1;
    (o[i]! /= l), (o[i + 1]! /= l), (o[i + 2]! /= l);
  }
  return o;
}

export function unpack(file: ArrayBuffer, points: number): Draped[] | undefined {
  const b = new DataView(file);
  if (b.byteLength < 12 || b.getUint32(0, true) !== 0x50415244 || b.getUint32(4, true) !== points) return;
  let o = 12;
  return Array.from({ length: b.getUint32(8, true) }, () => {
    const m = b.getUint32(o, true), n = b.getUint32(o + 4, true), tall = b.getUint32(o + 8, true) / 1e6;
    o += 12;
    const tris = Uint16Array.from({ length: m }, (_, i) => b.getUint16(o + i * 2, true));
    o += m * 2;
    const sets = [0, 1].map(() => { const s = Float32Array.from({ length: n * 3 }, (_, i) => b.getInt16(o + i * 2, true) / 50000); o += n * 6; return s; });
    return { tris, tall, sets };
  });
}

/** What of a draped garment is the same on every body. */
const known = new WeakMap<Draped, { f: Fine; skin: [Uint16Array, Float32Array] }>();
let first: { p: Float32Array; near: number[][] } | undefined;
export function parts(kit: Kit, g: Draped) {
  let k = known.get(g);
  if (!k) { const f = fine(kit.tights, g.tris); known.set(g, (k = { f, skin: bones(kit, kit.tights, f) })); }
  return k;
}

/** The body that the clothes fell on. */
/** A finer mesh keeps the flat facets of the coarse one: this rounds them off, for places and for what is painted on them. Its open edges stay. */
export function even(n: number, index: ArrayLike<number>, a: Float32Array, size: number, stay?: (i: number, j: number, k: number) => boolean): Float32Array {
  const sides = new Map<number, number>();
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const i = index[t + k]!, j = index[t + ((k + 1) % 3)]!, q = Math.min(i, j) * n + Math.max(i, j); sides.set(q, (sides.get(q) ?? 0) + 1); }
  const count = new Float32Array(n), hold = new Uint8Array(n * size), I: number[] = [], J: number[] = [], o = a.slice();
  for (const [q, c] of sides) {
    const i = Math.floor(q / n), j = q % n;
    I.push(i), J.push(j), count[i]!++, count[j]!++;
    for (let k = 0; k < size; k++) if (c < 2 || stay?.(i, j, k)) hold[i * size + k] = hold[j * size + k] = 1;
  }
  for (const w of [0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.5]) {
    const m = new Float32Array(n * size);
    for (let q = 0; q < I.length; q++) { const i = I[q]! * size, j = J[q]! * size; for (let k = 0; k < size; k++) (m[i + k]! += o[j + k]!), (m[j + k]! += o[i + k]!); }
    for (let i = 0; i < n; i++) for (let k = i * size; k < i * size + size; k++) if (!hold[k] && count[i]) o[k]! += (m[k]! / count[i]! - o[k]!) * w;
  }
  return o;
}

export const MODEL = { male: 0.5, african: 0, asian: 0, caucasian: 1, face: {} };

/** A draped garment on this teenager: where its points lie standing and sitting, before the bones move them. */
export function fit(kit: Kit, g: Draped, p: Float32Array, coord: Float32Array, tall: number): THREE.BufferGeometry & { userData: { coarse: Float32Array } } {
  const s = kit.tights, { f, skin } = parts(kit, g);
  if (!first) {
    const near: number[][] = Array.from({ length: s.n }, () => []);
    for (let t = 0; t < s.index.length; t += 3) for (let k = 0; k < 3; k++) near[s.of[s.index[t + k]!]!]!.push(s.of[s.index[t + ((k + 1) % 3)]!]!);
    first = { p: run(s, shape(kit.d, 15, MODEL)), near };
  }
  // how this body differs, without the details that cloth would not show
  const m = first, k = tall / g.tall;
  let by = Float32Array.from(p, (x, i) => x - m.p[i]! * k);
  for (let r = 0; r < 24; r++) {
    const y = by.slice();
    for (let i = 0; i < s.n; i++) { const l = m.near[i]!; for (let c = 0; c < 3; c++) { let q = 0; for (const j of l) q += by[j * 3 + c]!; y[i * 3 + c] = by[i * 3 + c]! * 0.4 + (q / l.length) * 0.6; } }
    by = y;
  }
  const base = middle(f, Float32Array.from(by, (x, i) => x + m.p[i]! * k), 3);
  const [up, sit] = g.sets.map((o) => Float32Array.from(o, (x, i) => base[i]! + x * k)) as [Float32Array, Float32Array];
  const at = middle(f, coord, 4), coarse = p.slice();
  for (let i = 0; i < f.n; i++) {
    const a = f.a[i]!, b = f.b[i]!;
    for (const c of [1, 2]) if (coord[a * 4 + c]! < -0.5 !== coord[b * 4 + c]! < -0.5) at[i * 4 + c] = Math.max(0, coord[a * 4 + c]!, coord[b * 4 + c]!);
    if (a === b) for (let c = 0; c < 3; c++) coarse[a * 3 + c] = up[i * 3 + c]!;
  }
  const on = even(f.n, f.index, at, 4, (i, j, k) => at[i * 4 + k]! < -0.5 !== at[j * 4 + k]! < -0.5);
  const o = new THREE.BufferGeometry() as ReturnType<typeof fit>, set = (n: string, a: Float32Array | Uint16Array, z: number) => o.setAttribute(n, new THREE.BufferAttribute(a, z));
  set("position", up, 3); set("normal", facing(f.n, f.index, up), 3);
  set("aSit", sit, 3); set("aSitN", facing(f.n, f.index, sit), 3);
  set("aRest", up, 3); set("aAt", on, 4);
  set("skinIndex", skin[0], 4); set("skinWeight", skin[1], 4);
  o.setIndex(new THREE.BufferAttribute(Uint16Array.from(f.index), 1));
  o.userData.coarse = coarse;
  return o;
}
