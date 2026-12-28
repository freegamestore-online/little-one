import * as THREE from "three";

const S = THREE.MathUtils.smoothstep;

/**
 * A hood lying down the back, and its two drawstrings. It is a rolled strip of cloth that runs round the collar: thin where
 * the two sides meet at the throat, thick and folded behind the neck. `out` is the finished sweater, at rest.
 */
export function hood(out: Float32Array, coord: Float32Array, at: number[], neck: number, bone: number) {
  const torso = at[1]! - at[3]!, zc = at[2]!, n = coord.length / 4, A = 56, B = 18;
  // where the collar runs, seen from above
  const ring: [number, number][] = [];
  for (let a = 0; a <= A; a++) ring.push([0, 0]);
  const hits = ring.map(() => 0);
  let cz = 0, cn = 0;
  const edge = (i: number) => neck + Math.max(-0.4, Math.min(0.4, (zc - out[i * 3 + 2]!) / torso)) * 0.32 - coord[i * 4]!;
  for (let i = 0; i < n; i++) if (coord[i * 4 + 1]! < 0.3 && Math.abs(edge(i)) < 0.06) { cz += out[i * 3 + 2]!; cn++; }
  cz /= Math.max(1, cn);
  for (let i = 0; i < n; i++) {
    if (coord[i * 4 + 1]! > 0.3 || Math.abs(edge(i)) > 0.07) continue;
    const x = out[i * 3]!, z = out[i * 3 + 2]! - cz, a = Math.round((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * A);
    for (let q = -3; q <= 3; q++) { const k = (((a + q) % A) + A) % A, w = 1 / (1 + q * q); ring[k]![0] += Math.hypot(x, z) * w; ring[k]![1] += out[i * 3 + 1]! * w; hits[k]! += w; }
  }
  const at2 = (a: number): [number, number] => { const k = ((a % A) + A) % A; return hits[k] ? [ring[k]![0] / hits[k]!, ring[k]![1] / hits[k]!] : [0.05, at[1]!]; };
  const smooth = (a: number): [number, number] => { let r = 0, y = 0, w = 0; for (let q = -4; q <= 4; q++) { const g = Math.exp(-q * q / 8), [p, h] = at2(a + q); r += p * g; y += h * g; w += g; } return [r / w, y / w]; };
  const u = torso / 0.5; // measured on a body with half a metre from hip to neck
  const pos: number[] = [], idx: number[] = [], si: number[] = [], sw: number[] = [];
  const add = (x: number, y: number, z: number) => { pos.push(x, y, z); si.push(bone, 0, 0, 0); sw.push(1, 0, 0, 0); };
  for (let a = 0; a <= A; a++) {
    const th = (a / A - 0.5) * 2 * Math.PI, f = Math.abs(th) / Math.PI;
    const k = S(f, 0.2, 0.8), tail = S(f, 0.62, 1);
    const [r, y] = smooth(a);
    const fold = Math.sin(th * 9) * 0.0022 * k + Math.sin(th * 5 + 1) * 0.003 * k;
    // the loop, seen from the side: up the neck, over, and down the back
    const loop = new THREE.CatmullRomCurve3([
      [0.002, -0.022], [0.001 + 0.004 * k, 0.008 + 0.01 * k], [0.007 + 0.012 * k, 0.012 + 0.024 * k + fold], [0.017 + 0.034 * k, 0.003 + 0.018 * k],
      [0.021 + 0.054 * k + fold, -0.016 - 0.03 * k], [0.019 + 0.052 * k + 0.004 * tail, -0.03 - 0.075 * k - 0.045 * tail], [0.012 + 0.016 * k, -0.034 - 0.085 * k - 0.04 * tail],
    ].map(([p, q]) => new THREE.Vector3(p! * u, q! * u, 0)), true, "centripetal");
    for (let b = 0; b < B; b++) {
      const p = loop.getPoint(b / B), crease = Math.sin(b * 1.4 + th * 3) * 0.0016 * k;
      const R = r - 0.004 * u + p.x + crease;
      add(Math.sin(th) * R, y + p.y - (1 - k) * 0.012 * u * S(0.12 - f, 0, 0.12), cz + Math.cos(th) * R);
    }
  }
  for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const p = a * B + b, q = a * B + ((b + 1) % B), s = p + B, t = q + B; idx.push(p, q, s, q, t, s); }
  const cut = idx.length;
  // the strings hang from the front of the collar on the chest
  const front = (x: number, y: number) => { let z = -9; for (let i = 0; i < n; i++) if (Math.abs(out[i * 3]! - x) < 0.022 && Math.abs(out[i * 3 + 1]! - y) < 0.022 && coord[i * 4 + 1]! < 0.3) z = Math.max(z, out[i * 3 + 2]!); return z; };
  for (const s of [-1, 1]) {
    const y0 = smooth(A / 2)[1] - 0.028 * u, pts: THREE.Vector3[] = [];
    for (let q = 0; q <= 6; q++) { const x = s * (0.026 + 0.004 * Math.sin(q * 1.1 + s)) * u, y = y0 - q * (s > 0 ? 0.021 : 0.024) * u; pts.push(new THREE.Vector3(x, y, front(x, y) + (q ? 0.0035 : -0.004) * u)); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0026 * u, 7), base = pos.length / 3;
    const P = tube.attributes.position!;
    for (let i = 0; i < P.count; i++) add(P.getX(i), P.getY(i), P.getZ(i));
    for (let i = 0; i < tube.index!.count; i++) idx.push(base + tube.index!.getX(i));
    tube.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.addGroup(0, cut, 0);
  g.addGroup(cut, idx.length - cut, 1);
  g.computeVertexNormals();
  return g;
}
