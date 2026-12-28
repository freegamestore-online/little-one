/** One round of Catmull-Clark smoothing, worked out once as sums so that it can run again each time the child changes. */
export interface Smooth {
  n: number; // smooth points
  r: number; // drawn points (a point on a texture seam is drawn twice)
  start: Uint32Array;
  from: Uint16Array;
  w: Float32Array;
  of: Uint32Array; // drawn point -> smooth point
  uv: Float32Array;
  index: Uint32Array; // triangles of drawn points
  src: Uint32Array; // the point each smooth point is nearest to
}

export function smooth(part: { v: Uint16Array; uv: Uint16Array; q: Uint16Array }, twice = true): Smooth {
  const { v, uv, q } = part;
  const F = q.length / 4;
  // points of the shape
  const ids = new Map<number, number>();
  const pts: number[] = [];
  const pt = (r: number) => {
    const b = v[r]!;
    let i = ids.get(b);
    if (i === undefined) ids.set(b, (i = pts.push(b) - 1));
    return i;
  };
  const poly: number[][] = [];
  const rpoly: number[][] = [];
  for (let f = 0; f < F; f++) {
    const r = [q[f * 4]!, q[f * 4 + 1]!, q[f * 4 + 2]!, q[f * 4 + 3]!];
    if (r[3] === r[2] || r[3] === r[0]) r.pop();
    rpoly.push(r);
    poly.push(r.map(pt));
  }
  const V = pts.length;
  if (!twice) {
    const index: number[] = [];
    for (const r of rpoly) for (let i = 2; i < r.length; i++) index.push(r[0]!, r[i - 1]!, r[i]!);
    const start = new Uint32Array(V + 1);
    for (let i = 0; i <= V; i++) start[i] = i;
    const of = new Uint32Array(v.length);
    v.forEach((_, i) => (of[i] = pt(i)));
    const o = new Float32Array(uv.length);
    uv.forEach((x, i) => (o[i] = x / 65535));
    return { n: V, r: v.length, start, from: Uint16Array.from(pts), w: new Float32Array(V).fill(1), of, uv: o, index: Uint32Array.from(index), src: Uint32Array.from(pts) };
  }
  const edge = new Map<number, number>();
  const ends: [number, number][] = [];
  const sides: number[][] = [];
  const key = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
  poly.forEach((p, f) =>
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length]!;
      let e = edge.get(key(a, b));
      if (e === undefined) {
        edge.set(key(a, b), (e = ends.push([a, b]) - 1));
        sides.push([]);
      }
      sides[e]!.push(f);
    }),
  );
  const E = ends.length;
  const sums: Map<number, number>[] = [];
  const add = (m: Map<number, number>, i: number, w: number) => m.set(i, (m.get(i) ?? 0) + w);
  const face = (m: Map<number, number>, f: number, w: number) => poly[f]!.forEach((i) => add(m, i, w / poly[f]!.length));
  const vf: number[][] = Array.from({ length: V }, () => []);
  const ve: number[][] = Array.from({ length: V }, () => []);
  poly.forEach((p, f) => p.forEach((i) => vf[i]!.push(f)));
  ends.forEach(([a, b], e) => (ve[a]!.push(e), ve[b]!.push(e)));
  for (let i = 0; i < V; i++) {
    const m = new Map<number, number>();
    const rim = ve[i]!.filter((e) => sides[e]!.length === 1);
    if (rim.length) {
      add(m, i, 0.75);
      if (rim.length === 2) for (const e of rim) add(m, ends[e]![0] === i ? ends[e]![1] : ends[e]![0], 0.125);
      else add(m, i, 0.25);
    } else {
      const n = vf[i]!.length;
      for (const f of vf[i]!) face(m, f, 1 / (n * n));
      for (const e of ve[i]!) for (const j of ends[e]!) add(m, j, 1 / (n * n));
      add(m, i, (n - 3) / n);
    }
    sums.push(m);
  }
  ends.forEach(([a, b], e) => {
    const m = new Map<number, number>();
    if (sides[e]!.length === 2) {
      add(m, a, 0.25);
      add(m, b, 0.25);
      for (const f of sides[e]!) face(m, f, 0.25);
    } else {
      add(m, a, 0.5);
      add(m, b, 0.5);
    }
    sums.push(m);
  });
  for (let f = 0; f < F; f++) {
    const m = new Map<number, number>();
    face(m, f, 1);
    sums.push(m);
  }
  const n = sums.length;
  const start = new Uint32Array(n + 1);
  let total = 0;
  sums.forEach((m, i) => ((start[i] = total), (total += m.size)));
  start[n] = total;
  const from = new Uint16Array(total);
  const w = new Float32Array(total);
  const src = new Uint32Array(n);
  let o = 0;
  sums.forEach((m, i) => {
    let best = -1;
    for (const [j, k] of m) {
      from[o] = pts[j]!;
      w[o++] = k;
      if (k > best) ((best = k), (src[i] = pts[j]!));
    }
  });
  // drawn points
  const of: number[] = [];
  const uvs: number[] = [];
  const put = (p: number, a: number, b: number) => (of.push(p), uvs.push(a, b), of.length - 1);
  const U = (r: number) => uv[r * 2]! / 65535;
  const W = (r: number) => uv[r * 2 + 1]! / 65535;
  const rv = new Map<number, number>();
  const re = new Map<number, number>();
  const index: number[] = [];
  rpoly.forEach((r, f) => {
    const corner = r.map((x, i) => {
      let k = rv.get(x);
      if (k === undefined) rv.set(x, (k = put(poly[f]![i]!, U(x), W(x))));
      return k;
    });
    const mid = r.map((x, i) => {
      const y = r[(i + 1) % r.length]!;
      let k = re.get(key(x, y));
      if (k === undefined) re.set(key(x, y), (k = put(V + edge.get(key(poly[f]![i]!, poly[f]![(i + 1) % r.length]!))!, (U(x) + U(y)) / 2, (W(x) + W(y)) / 2)));
      return k;
    });
    const c = put(V + E + f, r.reduce((s, x) => s + U(x), 0) / r.length, r.reduce((s, x) => s + W(x), 0) / r.length);
    r.forEach((_, i) => {
      const a = corner[i]!, b = mid[i]!, d = mid[(i + r.length - 1) % r.length]!;
      index.push(a, b, c, a, c, d);
    });
  });
  return { n, r: of.length, start, from, w, of: Uint32Array.from(of), uv: Float32Array.from(uvs), index: Uint32Array.from(index), src };
}

export function run(s: Smooth, p: ArrayLike<number>, out = new Float32Array(s.n * 3)): Float32Array {
  for (let i = 0; i < s.n; i++) {
    let x = 0, y = 0, z = 0;
    for (let k = s.start[i]!; k < s.start[i + 1]!; k++) {
      const j = s.from[k]! * 3, w = s.w[k]!;
      x += p[j]! * w;
      y += p[j + 1]! * w;
      z += p[j + 2]! * w;
    }
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}

/** Normals of the smooth points. */
export function lean(s: Smooth, p: Float32Array, out = new Float32Array(s.n * 3), to = s.index.length): Float32Array {
  out.fill(0);
  const { index, of } = s;
  for (let t = 0; t < to; t += 3) {
    const a = of[index[t]!]! * 3, b = of[index[t + 1]!]! * 3, c = of[index[t + 2]!]! * 3;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!;
    const wx = p[c]! - p[a]!, wy = p[c + 1]! - p[a + 1]!, wz = p[c + 2]! - p[a + 2]!;
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    out[a]! += x; out[a + 1]! += y; out[a + 2]! += z;
    out[b]! += x; out[b + 1]! += y; out[b + 2]! += z;
    out[c]! += x; out[c + 1]! += y; out[c + 2]! += z;
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i]!, out[i + 1]!, out[i + 2]!) || 1;
    out[i]! /= l; out[i + 1]! /= l; out[i + 2]! /= l;
  }
  return out;
}
