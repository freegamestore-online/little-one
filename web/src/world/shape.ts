/**
 * The child's body, as numbers. One mesh serves every age: it is blended between a baby, a child and a young
 * adult, and adjusted for each age, so that the same invented child can be seen growing up.
 * The mesh is made from MakeHuman's CC0 base by scripts/bake-body.py.
 */
export interface Part { v: Uint16Array; uv: Uint16Array; q: Uint16Array }
export interface Sparse { i: Uint16Array; d: Int16Array }
export interface Data {
  n: number;
  k: number;
  scale: number;
  bones: string[];
  parent: number[];
  base: Int16Array;
  anchors: Record<string, Int16Array>;
  si: Uint8Array;
  sw: Uint8Array;
  mk: Uint8Array; // 8 a point: lips, lids, blush, shade as a baby, shade grown, nails, ears, scalp
  parts: Record<string, Part>;
  sparse: Record<string, Sparse>;
  eyes: { l: [number, number]; r: [number, number] };
}

export function parse(buf: ArrayBuffer): Data {
  const len = new DataView(buf).getUint32(4, true);
  const m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)));
  const at = 8 + len;
  const get = (name: string): any => {
    const [o, t, n] = m.arrays[name] as [number, string, number];
    const C = t === "i2" ? Int16Array : t === "u2" ? Uint16Array : Uint8Array;
    return new C(buf, at + o, n);
  };
  const anchors: Data["anchors"] = {};
  (m.names as string[]).forEach((s, i) => (anchors[s] = get(`a${i}`)));
  const parts: Data["parts"] = {};
  for (const p of Object.keys(m.parts)) parts[p] = { v: get(`${p}.v`), uv: get(`${p}.uv`), q: get(`${p}.q`) };
  const sparse: Data["sparse"] = {};
  for (const s of m.sparse as string[]) sparse[s] = { i: get(`${s}.i`), d: get(`${s}.d`) };
  return { n: m.n, k: m.k, scale: m.scale, bones: m.bones, parent: m.parent, base: get("base"), anchors, si: get("si"), sw: get("sw"), mk: get("mk"), parts, sparse, eyes: m.eyes };
}

/** What a child is born with. */
export interface Genes {
  male: number; // 0 or 1
  african: number;
  asian: number;
  caucasian: number;
  face: Record<string, number>; // small lasting differences, by feature
}

/** Middle heights in metres (WHO to 5 years, CDC after), girls and boys. */
const AGES = [0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const GIRL = [49, 59.8, 65.7, 74, 80.7, 86.4, 95.1, 102.7, 109.4, 115, 121.5, 127.5, 133, 138, 144, 151, 157, 160.5, 162, 162.5, 163, 163];
const BOY = [50, 61.4, 67.6, 75.7, 82.3, 87.8, 96.1, 103.3, 110, 115.5, 122, 128, 133.5, 138.5, 143.5, 149, 156, 164, 170, 173.5, 175, 176];
export function pick(xs: number[], ys: number[], x: number) {
  if (x <= xs[0]!) return ys[0]!;
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]!) return ys[i - 1]! + ((ys[i]! - ys[i - 1]!) * (x - xs[i - 1]!)) / (xs[i]! - xs[i - 1]!);
  return ys.at(-1)!;
}
export const height = (age: number, male: number) => (pick(AGES, GIRL, age) * (1 - male) + pick(AGES, BOY, age) * male) / 100;

/** How far along baby (0), child (1), young adult (2) each age is. */
const GROW: [number[], number[]] = [[0, 0.25, 1, 2, 3, 4, 6, 8.5, 10, 12, 14, 16, 18], [0, 0, 0.13, 0.33, 0.47, 0.6, 0.82, 1, 1.1, 1.32, 1.58, 1.8, 1.95]];

/** Changes to the face and body that belong to an age. Keys are ages, values are strengths. */
const AGE_AT = [0, 0.3, 1, 2, 4, 8, 12, 15, 18];
const BY_AGE: Record<string, number[]> = {};
export const tune = (t: Record<string, number[]>) => void Object.assign(BY_AGE, t);

export function shape(d: Data, age: number, g: Genes): Float32Array {
  const out = new Float32Array(d.n * 3);
  for (let i = 0; i < out.length; i++) out[i] = d.base[i]!;
  const t = pick(GROW[0], GROW[1], age);
  const w = { baby: Math.max(0, 1 - t), child: t < 1 ? t : 2 - t, young: Math.max(0, t - 1) };
  const sum = g.african + g.asian + g.caucasian;
  const add = (a: Int16Array, k: number) => {
    if (k) for (let i = 0; i < out.length; i++) out[i]! += a[i]! * k;
  };
  for (const e of ["african", "asian", "caucasian"] as const) {
    const k = g[e] / sum;
    if (!k) continue;
    add(d.anchors[`${e}-any-baby`]!, k * w.baby);
    for (const a of ["child", "young"] as const) {
      add(d.anchors[`${e}-male-${a}`]!, k * w[a] * g.male);
      add(d.anchors[`${e}-female-${a}`]!, k * w[a] * (1 - g.male));
    }
    // every child's chest is kept flat under the clothes
    const m = d.anchors[`${e}-male-young`]!, f = d.anchors[`${e}-female-young`]!, q = k * w.young * (1 - g.male), a = d.bones.indexOf("spine_02"), b = d.bones.indexOf("spine_03");
    if (q > 0)
      for (let i = 0; i < d.n; i++) {
        let on = 0;
        for (let j = 0; j < 4; j++) if (d.si[i * 4 + j] === a || d.si[i * 4 + j] === b) on += d.sw[i * 4 + j]!;
        if (on) out[i * 3 + 2]! += (m[i * 3 + 2]! - f[i * 3 + 2]!) * q * Math.min(1, (on / 255) * 1.3);
      }
  }
  const more: Record<string, number> = {};
  for (const [f, ys] of Object.entries(BY_AGE)) more[f] = pick(AGE_AT, ys, age);
  for (const [f, k] of Object.entries(g.face)) more[f] = (more[f] ?? 0) + k;
  const small = 1 - 0.45 * Math.max(0, 1 - t); // the shapes were made for a grown head
  for (const [f, k] of Object.entries(more)) {
    const s = d.sparse[`f:${f}`];
    if (!s) throw new Error(`no feature ${f}`);
    if (k) for (let i = 0; i < s.i.length; i++) for (let c = 0; c < 3; c++) out[s.i[i]! * 3 + c]! += s.d[i * 3 + c]! * k * small;
  }
  reshape(d, out, age);
  // To metres, feet on the floor, at the height for the age.
  let lo = 1e9;
  let hi = -1e9;
  for (let i = 0; i < 13380; i++) {
    const y = out[i * 3 + 1]!;
    if (y < lo) lo = y;
    if (y > hi) hi = y;
  }
  const s = height(age, g.male) / (hi - lo);
  for (let i = 0; i < d.n; i++) {
    out[i * 3]! *= s;
    out[i * 3 + 1] = (out[i * 3 + 1]! - lo) * s;
    out[i * 3 + 2]! *= s;
  }
  return out;
}

/**
 * Larger head and shorter limbs for the very young, which the source model lacks. A newborn's head is a quarter of
 * its length. Each part is stretched about the joint it hangs from, and the skin follows the bones between them.
 */
function reshape(d: Data, p: Float32Array, age: number) {
  const at = [0, 0.3, 1, 2, 3.5, 6];
  const head = pick(at, [1.2, 1.17, 1.1, 1.06, 1.02, 1], age);
  const leg = pick(at, [0.76, 0.8, 0.88, 0.94, 0.98, 1], age);
  const arm = pick(at, [0.86, 0.88, 0.93, 0.97, 1, 1], age);
  if (head === 1 && leg === 1 && arm === 1) return;
  const under = (b: string, root: string) => {
    for (let i = d.bones.indexOf(b); i >= 0; i = d.parent[i]!) if (d.bones[i] === root) return true;
    return false;
  };
  type T = { o: number[]; k: number; axis?: number[] };
  const T: (T | null)[] = d.bones.map((b) => {
    if (under(b, "head")) return { o: joint(d, p, "neck_01"), k: head };
    for (const s of ["_l", "_r"]) {
      if (under(b, `thigh${s}`)) return { o: joint(d, p, `thigh${s}`), k: leg, axis: [0, 1, 0] };
      if (under(b, `upperarm${s}`)) {
        const a = joint(d, p, `upperarm${s}`), z = joint(d, p, `hand${s}`);
        const v = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], l = Math.hypot(...v);
        return { o: a, k: arm, axis: v.map((x) => x / l) };
      }
    }
    return null;
  });
  const move = (t: T, i: number, w: number, acc: number[]) => {
    const v = [p[i]! - t.o[0]!, p[i + 1]! - t.o[1]!, p[i + 2]! - t.o[2]!];
    if (t.axis) {
      const l = (v[0]! * t.axis[0]! + v[1]! * t.axis[1]! + v[2]! * t.axis[2]!) * (t.k - 1) * w;
      for (let c = 0; c < 3; c++) acc[c]! += t.axis[c]! * l;
    } else for (let c = 0; c < 3; c++) acc[c]! += v[c]! * (t.k - 1) * w;
  };
  for (let i = 0; i < d.k; i++) {
    const acc = [0, 0, 0];
    let any = false;
    for (let c = 0; c < 4; c++) {
      const w = d.sw[i * 4 + c]!, t = T[d.si[i * 4 + c]!];
      if (w && t) ((any = true), move(t, i * 3, w / 255, acc));
    }
    if (any) for (let c = 0; c < 3; c++) p[i * 3 + c]! += acc[c]!;
  }
  const n = d.bones.length;
  for (let i = 0; i < n * 2; i++) {
    const t = T[i % n];
    if (!t) continue;
    const acc = [0, 0, 0];
    move(t, (d.k + i) * 3, 1, acc);
    for (let c = 0; c < 3; c++) p[(d.k + i) * 3 + c]! += acc[c]!;
  }
}

export const joint = (d: Data, p: Float32Array, b: string, tail = false): [number, number, number] => {
  const i = (d.k + d.bones.indexOf(b) + (tail ? d.bones.length : 0)) * 3;
  return [p[i]!, p[i + 1]!, p[i + 2]!];
};

/** Smooth normals, shared along the seams of the texture. */
export function normals(d: Data, p: Float32Array, parts: string[], n = new Float32Array(d.n * 3)): Float32Array {
  n.fill(0);
  for (const name of parts) {
    const { v, q } = d.parts[name]!;
    for (let f = 0; f < q.length; f += 4) {
      const a = v[q[f]!]! * 3, b = v[q[f + 1]!]! * 3, c = v[q[f + 2]!]! * 3, e = v[q[f + 3]!]! * 3;
      const ux = p[c]! - p[a]!, uy = p[c + 1]! - p[a + 1]!, uz = p[c + 2]! - p[a + 2]!;
      const wx = p[e]! - p[b]!, wy = p[e + 1]! - p[b + 1]!, wz = p[e + 2]! - p[b + 2]!;
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      for (const i of c === e ? [a, b, c] : [a, b, c, e]) {
        n[i]! += x;
        n[i + 1]! += y;
        n[i + 2]! += z;
      }
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
    n[i]! /= l;
    n[i + 1]! /= l;
    n[i + 2]! /= l;
  }
  return n;
}
