import * as THREE from "three";
import type { Child } from "./child";
import { posed } from "./seat";

const NX = 72, NZ = 104, W = 0.6, D = 0.92, STEP = D / NZ;
/**
 * A feeding cushion that takes the shape of the baby in it: it rises behind the back and the head, comes up a little at
 * the sides, and is pressed in wherever the body lies on it. Measured from the spot, with the seat of the chair `under` it.
 */
export function cradle(c: Child, lift: number, under: number, m: THREE.Material, piping: THREE.Material): THREE.Group {
  const skin: { i: number }[] = [];
  for (let i = 0; i < 13380; i++) if (c.kit.d.sw[i * 4]) skin.push({ i });
  const q = posed(c, skin);
  const z0 = -0.5, at = (ix: number, iz: number) => iz * (NX + 1) + ix, n = (NX + 1) * (NZ + 1);
  const X = (ix: number) => (ix / NX - 0.5) * W, Z = (iz: number) => z0 + iz * STEP;
  // the underside of the body, seen from below
  const body = new Float32Array(n).fill(9), row = new Float32Array(NZ + 1).fill(9);
  for (let k = 0; k < skin.length; k++) {
    const fx = (q[k * 3]! / W + 0.5) * NX, fz = (q[k * 3 + 2]! - z0) / STEP, y = q[k * 3 + 1]! + lift;
    for (let a = Math.floor(fx) - 1; a <= Math.floor(fx) + 2; a++) for (let b = Math.floor(fz) - 1; b <= Math.floor(fz) + 2; b++) {
      if (a < 0 || b < 0 || a > NX || b > NZ) continue;
      const j = at(a, b);
      if (y < body[j]!) body[j] = y;
      if (y < row[b]!) row[b] = y;
    }
  }
  const first = row.findIndex((v) => v < 9), last = NZ - [...row].reverse().findIndex((v) => v < 9);
  // the head end runs on upwards, the foot end stays level
  const rise = (row[first + 4]! - row[first + 16]!) / 12;
  for (let i = first + 3; i >= 0; i--) row[i] = row[i + 1]! + Math.max(0, rise) * 0.55;
  for (let i = last - 2; i <= NZ; i++) row[i] = row[i - 1]!;
  const line = row.slice();
  for (let t = 0; t < 26; t++) { const o = line.slice(); for (let i = 1; i < NZ; i++) line[i] = (o[i - 1]! + 2 * o[i]! + o[i + 1]!) / 4; line[NZ] = line[NZ - 1]!; }
  const H = c.size.height, half = Math.min(W / 2 - 0.02, 0.13 + H * 0.2), head = Z(first) - 0.05, foot = Math.min(z0 + D - 0.01, Z(last) + 0.05);
  const h = new Float32Array(n), press = new Float32Array(n);
  for (let iz = 0; iz <= NZ; iz++) for (let ix = 0; ix <= NX; ix++) {
    const u = Math.min(1, Math.abs(X(ix)) / half);
    h[at(ix, iz)] = line[iz]! + 0.014 + H * 0.075 * u ** 2.2;
  }
  for (let t = 0; t < 7; t++) {
    for (let j = 0; j < n; j++) if (h[j]! > body[j]! - 0.0015) h[j] = body[j]! - 0.0015;
    press.set(h);
    if (t < 6) for (let iz = 1; iz < NZ; iz++) for (let ix = 1; ix < NX; ix++) { const j = at(ix, iz); h[j] = press[j]! * 0.4 + 0.15 * (press[j - 1]! + press[j + 1]! + press[j - NX - 1]! + press[j + NX + 1]!); }
  }
  // where the body is close above it, less light gets in
  const dark = new Float32Array(n);
  for (let j = 0; j < n; j++) dark[j] = body[j]! < 9 ? Math.exp(-(body[j]! - h[j]!) / 0.035) : 0;
  for (let t = 0; t < 9; t++) {
    const o = dark.slice();
    for (let iz = 1; iz < NZ; iz++) for (let ix = 1; ix < NX; ix++) { const j = at(ix, iz); dark[j] = o[j]! * 0.4 + 0.15 * (o[j - 1]! + o[j + 1]! + o[j - NX - 1]! + o[j + NX + 1]!); }
  }
  const col = new Float32Array(n * 3);
  // the outline is a rounded shape; the side falls to the chair with a soft shoulder
  const pos = new Float32Array(n * 3), idx: number[] = [], rim: THREE.Vector3[] = [];
  const mz = (head + foot) / 2, lz = (foot - head) / 2;
  for (let iz = 0; iz <= NZ; iz++) for (let ix = 0; ix <= NX; ix++) {
    // squares are bent into the outline so that its edge is smooth
    const a = (ix / NX) * 2 - 1, b = (iz / NZ) * 2 - 1, r = Math.max(Math.abs(a), Math.abs(b));
    const k = r < 1e-4 ? 0 : r / (Math.abs(a) ** 3.2 + Math.abs(b) ** 3.2) ** (1 / 3.2);
    const x = a * k * half, z = mz + b * k * lz;
    const gx = Math.max(0, Math.min(NX - 0.001, (x / W + 0.5) * NX)), gz = Math.max(0, Math.min(NZ - 0.001, (z - z0) / STEP)), i = Math.floor(gx), j = Math.floor(gz), s = gx - i, t = gz - j;
    const mix = (f: Float32Array) => (f[at(i, j)]! * (1 - s) + f[at(i + 1, j)]! * s) * (1 - t) + (f[at(i, j + 1)]! * (1 - s) + f[at(i + 1, j + 1)]! * s) * t;
    const y = mix(h), shade = 0.72 * mix(dark);
    col.set([1 - shade * 0.85, 1 - shade, 1 - shade * 1.08], at(ix, iz) * 3);
    const e = Math.max(0, (r - 0.86) / 0.14), side = Math.sqrt(Math.max(0, 1 - e * e));
    pos.set([x * (1 + 0.05 * Math.sin(Math.min(1, e) * Math.PI)), under + (y - under) * side, z], at(ix, iz) * 3);
    if (ix < NX && iz < NZ) idx.push(at(ix, iz), at(ix, iz + 1), at(ix + 1, iz), at(ix + 1, iz), at(ix, iz + 1), at(ix + 1, iz + 1));
  }
  // a line of piping round the shoulder
  const R = Math.round(NX * 0.07);
  const add = (ix: number, iz: number) => rim.push(new THREE.Vector3().fromArray(pos, at(ix, iz) * 3));
  const Rz = Math.round(NZ * 0.07);
  for (let i = R; i < NX - R; i += 6) add(i, Rz);
  for (let i = Rz; i < NZ - Rz; i += 6) add(NX - R, i);
  for (let i = NX - R; i > R; i -= 6) add(i, NZ - Rz);
  for (let i = NZ - Rz; i > Rz; i -= 6) add(R, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, m), p = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 160, 0.0045, 8, true), piping);
  o.castShadow = o.receiveShadow = p.castShadow = p.receiveShadow = true;
  const all = new THREE.Group();
  all.add(o, p);
  return all;
}
