import { fit } from "./drape";
import * as THREE from "three";
import { geometry, type Kit } from "./child";
import { joint } from "./shape";
import { lean, run, type Smooth } from "./smooth";
import { grain } from "./noise";
import { hood } from "./hood";

/** A garment. neck, waist: 0 at the hips, 1 at the base of the neck. arm: 0 shoulder, 1 elbow, 2 wrist. leg: 0 hip, 1 knee, 2 ankle, 3 toes. */
export interface Cut {
  neck: number;
  low?: number; // where it ends below, if it is a top
  arm: number;
  leg: number;
  /** Socks and shoes start here on the leg. */
  from?: number;
  loose: number; // metres, at the body
  color: string;
  color2?: string;
  pattern?: 0 | 1 | 2 | 3 | 4; // plain, stripes, dots, stars, denim
  rib?: string;
  soft?: number;
  snaps?: boolean;
  over?: number; // layer
  /** Cut like older children's clothes: straight legs and sleeves that fall in folds. How deep the folds are. */
  folds?: number;
  hood?: boolean;
  /** A ribbed band that gathers the bottom of a sweater. */
  band?: boolean;
  sneaker?: boolean;
}

/** Where each point of a surface is on the body: up the trunk, along the arm, along the leg. */
export function coords(kit: Kit, rest: Float32Array, s: Smooth, p: Float32Array) {
  const { d } = kit;
  const J = (b: string, t = false) => new THREE.Vector3(...joint(d, rest, b, t));
  const neck = J("neck_01"), hip = J("thigh_l"), sho = J("upperarm_l"), elb = J("lowerarm_l"), wri = J("hand_l"), kne = J("calf_l"), ank = J("foot_l"), toe = J("ball_l", true);
  const coord = new Float32Array(s.n * 4);
  const v = new THREE.Vector3();
  const along = (a: THREE.Vector3, b: THREE.Vector3) => {
    const e = b.clone().sub(a);
    return v.clone().sub(a).dot(e) / e.lengthSq();
  };
  const arms = new Set(["upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky"]);
  const legs = new Set(["thigh", "calf", "foot", "ball"]);
  const kind = d.bones.map((b) => (arms.has(b.split("_")[0]!) ? 1 : legs.has(b.split("_")[0]!) ? 2 : 0));
  for (let i = 0; i < s.n; i++) {
    let wa = 0, wl = 0;
    for (let k = s.start[i]!; k < s.start[i + 1]!; k++) {
      const j = s.from[k]!;
      for (let q = 0; q < 4; q++) {
        const w = (d.sw[j * 4 + q]! / 255) * s.w[k]!, t = kind[d.si[j * 4 + q]!]!;
        if (t === 1) wa += w;
        if (t === 2) wl += w;
      }
    }
    v.set(Math.abs(p[i * 3]!), p[i * 3 + 1]!, p[i * 3 + 2]!);
    const up = (v.y - hip.y) / (neck.y - hip.y);
    // round a joint the two halves of a limb run into each other, so that hems and stripes stay level there
    const join = (x: number, y: number) => x + (y - x) * THREE.MathUtils.smoothstep((x + y) / 2, 0.75, 1.25);
    let a = join(along(sho, elb), 1 + along(elb, wri)), l = join(along(hip, kne), 1 + along(kne, ank));
    if (l > 1.9 && v.z - ank.z > 0) l = Math.max(l, 2 + (v.z - ank.z) / Math.max(0.001, toe.z - ank.z));
    if (wa < 0.35) a = -1;
    if (wl < 0.35) l = -1;
    coord[i * 4] = up;
    coord[i * 4 + 1] = a;
    coord[i * 4 + 2] = l;
  }
  let round = 0, some = 0;
  for (let i = 0; i < s.n; i++) if (coord[i * 4 + 1]! < 0 && coord[i * 4 + 2]! < 0 && coord[i * 4]! < 0.8) { round += Math.hypot(p[i * 3]!, p[i * 3 + 2]! - neck.z); some++; }
  return { round: round / Math.max(1, some), coord, at: [sho.x, neck.y, neck.z, hip.y], neck, hip, drop: ank.y, arm: limb(p, coord, 1, [sho, elb, wri]), leg: limb(p, coord, 2, [hip, kne, ank]) };
}

/** A limb as two straight tubes: its three joints, and how thick it is on average. */
function limb(p: Float32Array, coord: Float32Array, k: 1 | 2, at: THREE.Vector3[]) {
  const v = new THREE.Vector3(), dir = new THREE.Vector3();
  let sum = 0, n = 0;
  for (let i = 0; i * 4 < coord.length; i++) {
    const c = coord[i * 4 + k]!;
    if (c < 0.3 || c > 1.8) continue;
    const a = at[c < 1 ? 0 : 1]!;
    dir.copy(at[c < 1 ? 1 : 2]!).sub(a).normalize();
    v.set(Math.abs(p[i * 3]!), p[i * 3 + 1]!, p[i * 3 + 2]!).sub(a);
    sum += v.addScaledVector(dir, -v.dot(dir)).length();
    n++;
  }
  return at.map((a) => new THREE.Vector4(a.x, a.y, a.z, sum / Math.max(1, n)));
}

/** The pattern of a garment, before it hangs: where its points lie round the body, and which triangles belong to it. */
export function sew(kit: Kit, rest: Float32Array, c: Cut, over?: Float32Array) {
  const s = kit.tights, bare = run(s, rest), p = over ?? bare, slim = !!over;
  const n = lean(s, p);
  const { coord, at, hip, arm, leg, round } = coords(kit, rest, s, bare);
  const out = p.slice();
  const top = c.low !== undefined;
  if (c.folds && c.leg > 1.5) {
    // long trousers end in a level ring round the ankle, whatever the foot does
    const a = leg[1]!, b = leg[2]!, e = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), v = new THREE.Vector3();
    for (let i = 0; i < s.n; i++) if (coord[i * 4 + 2]! > 1.6) coord[i * 4 + 2] = 1 + v.set(Math.abs(p[i * 3]!) - a.x, p[i * 3 + 1]! - a.y, p[i * 3 + 2]! - a.z).dot(e) / e.lengthSq();
  }
  for (let i = 0; i < s.n; i++) {
    const up = coord[i * 4]!, a = coord[i * 4 + 1]!, l = coord[i * 4 + 2]!;
    let give = c.loose + (c.over ?? 0) * 0.0035;
    if (a > 0) give *= a > c.arm - 0.25 && c.arm > 1.5 ? 0.45 : c.folds ? 0.2 + 0.5 * THREE.MathUtils.smoothstep(a, 0.05, 0.6) : 0.85;
    if (l > 2) give *= 0.35;
    // trousers are tucked away under what hangs over them
    if (c.neck < 0.6 && c.leg > 1 && a < 0) give *= 0.25 + 0.75 * (1 - THREE.MathUtils.smoothstep(up, slim ? 0.08 : -0.12, slim ? 0.24 : 0.06));
    // close at the collar and the shoulders, loose below
    if (a < 0.3) give *= 1 - 0.85 * THREE.MathUtils.smoothstep(up, c.neck - 0.32, c.neck - 0.02);
    const wav = (Math.sin(p[i * 3]! * 61 + p[i * 3 + 1]! * 23) + Math.sin(p[i * 3 + 1]! * 47 - p[i * 3 + 2]! * 71)) * 0.12 * c.loose;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = p[i * 3 + k]! + n[i * 3 + k]! * (give + wav + 0.0012);
    coord[i * 4 + 3] = give;
  }
  // Cloth bridges hollows instead of following them.
  relax(s, out, p, n, Math.round(3 + c.loose * 500) + (c.soft && !c.from ? 90 : 0) + (slim && !top ? 260 : 0));
  if (c.neck < 0.6 && c.leg > 1) for (let i = 0; i < s.n; i++) { const t = (slim ? THREE.MathUtils.smoothstep(coord[i * 4]!, 0.12, 0.26) : THREE.MathUtils.smoothstep(coord[i * 4]!, -0.08, 0.05)) * (coord[i * 4 + 2]! > 0.2 ? 0 : 1); for (let k = 0; k < 3; k++) out[i * 3 + k] = out[i * 3 + k]! * (1 - t) + (p[i * 3 + k]! + n[i * 3 + k]! * 0.002) * t; }
  if (slim) relax(s, out, p, n, 12);
  if (top) hang(s.n, out, coord, at as number[], hip.y, c.loose);
  if (c.folds) {
    if (c.leg > 1.5) straight(s.n, out, p, coord, 2, leg, slim ? [[0.1, 1.44], [0.5, 1.3], [1, 1.14], [1.5, 1.08], [2.2, 1.06]] : [[0.1, 1.42], [0.5, 1.24], [1, 1.1], [1.5, 1.08], [2.2, 1.1]]);
    if (c.arm > 0.5) straight(s.n, out, p, coord, 1, arm, slim ? (c.arm > 1.5 ? [[0.1, 1.1], [0.5, 1.14], [1, 1.17], [1.6, 1.16], [1.8, 1.08]] : [[0.1, 1.14], [0.5, 1.26], [1, 1.36]]) : c.arm > 1.5 ? [[0.1, 1.16], [0.45, 1.24], [1, 1.32], [1.6, 1.36], [1.8, 1.25]] : [[0.1, 1.18], [0.5, 1.36], [1, 1.55]]);
    relax(s, out, p, n, 5);
  }
  if (c.band) {
    for (let i = 0; i < s.n; i++) {
      if (coord[i * 4 + 1]! > 0) continue;
      const t = 1 - THREE.MathUtils.smoothstep(coord[i * 4]! - c.low!, 0.05, 0.17);
      if (t > 0) for (let k = 0; k < 3; k += 2) out[i * 3 + k] = out[i * 3 + k]! * (1 - 0.055 * t);
    }
  }
  // a collar lies on the neck, a cuff on the wrist
  for (let i = 0; i < s.n; i++) {
    const a = coord[i * 4 + 1]!, tilt = Math.max(-0.4, Math.min(0.4, (at[2]! - p[i * 3 + 2]!) / (at[1]! - at[3]!))) * 0.32;
    const u = c.neck + tilt - coord[i * 4]!;
    let t = a < 0.4 && !c.from && c.neck > 0.7 ? 1 - THREE.MathUtils.smoothstep(u, 0.03, 0.26) : 0;
    if (a > 0 && c.arm > 1.5) t = Math.max(t, 1 - THREE.MathUtils.smoothstep(c.arm - a, 0.04, 0.3));
    if (t > 0) for (let k = 0; k < 3; k++) out[i * 3 + k] = out[i * 3 + k]! * (1 - t) + (p[i * 3 + k]! + n[i * 3 + k]! * (0.0022 + 0.07 * c.loose + (c.over ?? 0) * 0.0008)) * t;
  }
  const keep: number[] = [], more = slim ? 0.11 : 0.05;
  const gone = (i: number) => {
    const [u, a, l] = [coord[i * 4]!, coord[i * 4 + 1]!, coord[i * 4 + 2]!];
    return (a > c.arm + more || (c.from !== undefined && l < c.from - 0.05) || l > c.leg + (slim ? 0.08 : 0.05) || (c.low !== undefined && a < 0 && u < c.low - more) || (a < 0.2 && u > c.neck + 0.12));
  };
  // Leave out what the cut removes, so that nothing hidden is drawn.
  for (let t = 0; t < s.index.length; t += 3) if (!(gone(s.of[s.index[t]!]!) && gone(s.of[s.index[t + 1]!]!) && gone(s.of[s.index[t + 2]!]!))) keep.push(t / 3);
  return { p: bare, out, coord, at, arm, leg, round, keep };
}

export function cloth(kit: Kit, rest: Float32Array, c: Cut, tall: number, age: number) {
  const { d, tights: s } = kit;
  const { p, out, coord, at, arm, leg, round, keep: tris } = sew(kit, rest, c);
  // teenagers' clothes have real folds, worked out beforehand
  const kind = age < 11 || !c.folds ? -1 : c.low === undefined ? (c.leg > 1.5 && c.neck < 0.6 ? 2 : -1) : c.arm > 1.5 ? 0 : c.arm > 0.5 ? 1 : -1, g = kit.draped?.[kind];
  let geo: THREE.BufferGeometry, lay = out as Float32Array<ArrayBuffer>;
  if (g) { const o = fit(kit, g, p, coord, tall); geo = o; lay = o.userData.coarse as Float32Array<ArrayBuffer>; }
  else {
    const nn = lean(s, out);
    geo = geometry(d, s, out, nn);
    const co = new Float32Array(s.r * 4);
    for (let r = 0; r < s.r; r++) for (let k = 0; k < 4; k++) co[r * 4 + k] = coord[s.of[r]! * 4 + k]!;
    geo.setAttribute("aAt", new THREE.BufferAttribute(co, 4));
    geo.setAttribute("aRest", new THREE.BufferAttribute((geo.attributes.position!.array as Float32Array).slice(), 3));
    geo.setIndex(tris.flatMap((t) => [s.index[t * 3]!, s.index[t * 3 + 1]!, s.index[t * 3 + 2]!]));
  }
  const mat = fabric(c, tall, age, [c.from ?? -9, ...at.slice(1)], arm, leg, round, !!g);
  return { geo, mat, shade: shadow(mat.userData.u, !!g), hood: c.hood ? hood(lay, coord, at as number[], c.neck, d.bones.indexOf("spine_03")) : undefined };
}

/** How much each part of a draped garment has gone from its standing folds to its sitting ones: left and right arm, left and right leg. */
const SIT = `attribute vec3 aSit, aSitN; uniform vec4 uSit;
float sitting() {
	float left = step( 0., aRest.x ), arm = mix( uSit.y, uSit.x, left ), leg = mix( uSit.w, uSit.z, left ), all = .5 * ( uSit.z + uSit.w );
	return aAt.y > 0. ? mix( all, arm, smoothstep( .1, .6, aAt.y ) ) : mix( all, leg, smoothstep( .05, .4, aAt.z ) );
}`;

/** Sleeves and trouser legs are sewn as tubes: they keep their width where the limb inside is thin. */
function straight(n: number, out: Float32Array, p: Float32Array, coord: Float32Array, k: 1 | 2, at: THREE.Vector4[], wide: [number, number][]) {
  const o = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const c = coord[i * 4 + k]!;
    if (c < 0.02 || c > 2.3) continue;
    const j = c < 1 ? 0 : 1, sx = p[i * 3]! < 0 ? -1 : 1;
    o.set(at[j]!.x, at[j]!.y, at[j]!.z);
    dir.set(at[j + 1]!.x, at[j + 1]!.y, at[j + 1]!.z).sub(o).normalize();
    const off = (a: Float32Array, q: THREE.Vector3) => { q.set(a[i * 3]! * sx, a[i * 3 + 1]!, a[i * 3 + 2]!).sub(o); return q.addScaledVector(dir, -q.dot(dir)); };
    const inside = off(p, b).length(), now = off(out, v).length();
    let w = wide[0]![1];
    for (let q = 1; q < wide.length; q++) { const [x0, y0] = wide[q - 1]!, [x1, y1] = wide[q]!; if (c >= x0) w = y0 + (y1 - y0) * Math.min(1, (c - x0) / (x1 - x0)); }
    const want = Math.max(inside + 0.004, w * at[0]!.w);
    const t = THREE.MathUtils.smoothstep(c, 0.15, 0.65);
    const f = ((want - now) * t) / Math.max(1e-4, now);
    out[i * 3] = out[i * 3]! + v.x * f * sx;
    out[i * 3 + 1] = out[i * 3 + 1]! + v.y * f;
    out[i * 3 + 2] = out[i * 3 + 2]! + v.z * f;
  }
}

/** A loose top hangs from its widest places and does not follow the body below. */
function hang(n: number, out: Float32Array, coord: Float32Array, at: number[], hip: number, loose: number) {
  const T = at[1]! - hip, A = 40, R = 26, y0 = -0.35, y1 = 1.0;
  let cz = 0, m = 0;
  for (let i = 0; i < n; i++) if (coord[i * 4 + 1]! < 0 && coord[i * 4]! > 0.1 && coord[i * 4]! < 0.9) { cz += out[i * 3 + 2]!; m++; }
  cz /= m;
  const g = new Float32Array(A * R);
  const cell = (i: number) => { const x = out[i * 3]!, z = out[i * 3 + 2]! - cz; return [((Math.atan2(x, z) / (2 * Math.PI) + 1) % 1) * A, ((out[i * 3 + 1]! - hip) / T - y0) / (y1 - y0) * (R - 1), Math.hypot(x, z)] as const; };
  for (let i = 0; i < n; i++) {
    if (coord[i * 4 + 1]! > -0.5) continue;
    const [a, r, d] = cell(i);
    if (r < 0 || r > R - 1) continue;
    for (let q = -1; q <= 1; q++) for (let w = 0; w <= 1; w++) { const k = Math.min(R - 1, Math.floor(r) + w) * A + ((Math.round(a) + q + A) % A); g[k] = Math.max(g[k]!, d); }
  }
  // from the shoulders down it only slowly comes back in
  for (let r = R - 2; r >= 0; r--) for (let a = 0; a < A; a++) g[r * A + a] = Math.max(g[r * A + a]!, g[(r + 1) * A + a]! * 0.988);
  for (let k = 0; k < 7; k++) { const h = g.slice(); for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) g[r * A + a] = (h[r * A + a]! * 2 + h[r * A + ((a + 1) % A)]! + h[r * A + ((a + A - 1) % A)]! + h[Math.min(R - 1, r + 1) * A + a]! + h[Math.max(0, r - 1) * A + a]!) / 6; }
  for (let i = 0; i < n; i++) {
    const u = coord[i * 4]!, arm = coord[i * 4 + 1]!;
    const k = THREE.MathUtils.smoothstep(0.93 - u, 0.0, 0.22) * (arm < 0 ? 1 : 1 - THREE.MathUtils.smoothstep(arm, 0, 0.2));
    if (k <= 0) continue;
    const [a, r, d] = cell(i);
    const r0 = Math.max(0, Math.min(R - 1.001, r)), ri = Math.floor(r0), rf = r0 - ri, ai = Math.floor(a) % A, af = a - Math.floor(a);
    const at2 = (p: number, q: number) => g[p * A + (q % A)]!;
    const e = (at2(ri, ai) * (1 - af) + at2(ri, ai + 1) * af) * (1 - rf) + (at2(ri + 1, ai) * (1 - af) + at2(ri + 1, ai + 1) * af) * rf;
    const f = (1 - u) * 0.5 * loose * Math.sin((a / A) * 6.283 * 7 + u * 5) * 0.25;
    const w = d < 1e-4 ? 1 : 1 + ((Math.max(d, e + f) - d) / d) * k;
    out[i * 3] = out[i * 3]! * w;
    out[i * 3 + 2] = cz + (out[i * 3 + 2]! - cz) * w;
  }
}

function relax(s: ReturnType<typeof smoothOf>, out: Float32Array, p: Float32Array, n: Float32Array, times: number) {
  const nb = neighbours(s);
  const t = out.slice();
  for (let k = 0; k < times; k++) {
    for (let i = 0; i < s.n; i++) {
      const l = nb[i]!;
      if (l.length < 4) continue;
      let x = 0, y = 0, z = 0;
      for (const j of l) ((x += out[j * 3]!), (y += out[j * 3 + 1]!), (z += out[j * 3 + 2]!));
      t[i * 3] = out[i * 3]! * 0.5 + (x / l.length) * 0.5;
      t[i * 3 + 1] = out[i * 3 + 1]! * 0.5 + (y / l.length) * 0.5;
      t[i * 3 + 2] = out[i * 3 + 2]! * 0.5 + (z / l.length) * 0.5;
    }
    for (let i = 0; i < s.n; i++) {
      // stay outside the body
      const g = (t[i * 3]! - p[i * 3]!) * n[i * 3]! + (t[i * 3 + 1]! - p[i * 3 + 1]!) * n[i * 3 + 1]! + (t[i * 3 + 2]! - p[i * 3 + 2]!) * n[i * 3 + 2]!;
      const m = Math.max(0, 0.0014 - g);
      for (let c = 0; c < 3; c++) out[i * 3 + c] = t[i * 3 + c]! + n[i * 3 + c]! * m;
    }
  }
}
const smoothOf = (k: Kit) => k.tights;
const nbs = new WeakMap<object, number[][]>();
export function neighbours(s: { n: number; index: Uint32Array; of: Uint32Array }): number[][] {
  let l = nbs.get(s);
  if (l) return l;
  const sets: Set<number>[] = Array.from({ length: s.n }, () => new Set());
  for (let t = 0; t < s.index.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = s.of[s.index[t + k]!]!, b = s.of[s.index[t + ((k + 1) % 3)]!]!;
      sets[a]!.add(b);
      sets[b]!.add(a);
    }
  nbs.set(s, (l = sets.map((x) => [...x])));
  return l;
}

const EDGE = `
	float torso = uAt.y - uAt.w;
	float ln = 9.;
	// the neck is a tilted ring, lower at the front
	float neckAt = uCut.x + clamp( ( uAt.z - vRest.z ) / torso, -.4, .4 ) * .32;
	ln = min( ln, ( neckAt - vAt.x + max( 0., vAt.y - .1 ) * 2. ) * torso + max( 0., abs( vRest.x ) - .17 * torso ) * .7 );
	float armLen = .55 * torso, legLen = .7 * torso;
	if ( vAt.y > -.5 ) ln = min( ln, ( uCut.z - vAt.y ) * armLen );
	if ( vAt.z > -.5 ) ln = min( ln, ( uCut.w - vAt.z ) * legLen );
	if ( vAt.y < 0. ) ln = min( ln, ( vAt.x - uCut.y ) * torso );
	if ( uAt.x > 0. ) ln = min( ln, ( vAt.z - uAt.x ) * legLen );
	if ( ln < 0. ) discard;`;

/** Shadows are cut the same way as the cloth. */
function shadow(u: Record<string, THREE.IUniform>, draped = false) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => (draped ? "draped shadow" : "cloth shadow");
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCut: u.uCut, uAt: u.uAt, uSit: u.uSit });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aAt; attribute vec3 aRest; varying vec4 vAt; varying vec3 vRest;" + (draped ? SIT : "")).replace("#include <uv_vertex>", "vAt = aAt; vRest = aRest;").replace("#include <begin_vertex>", draped ? "vec3 transformed = mix( position, aSit, sitting() );" : "#include <begin_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vAt; varying vec3 vRest; uniform vec4 uCut, uAt;").replace("#include <map_fragment>", EDGE);
  };
  return m;
}

export function fabric(c: Cut, tall: number, _age: number, at: number[], arm: THREE.Vector4[], leg: THREE.Vector4[], round: number, draped = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(c.color).lerp(new THREE.Color(1, 1, 1), 0.4), specularIntensity: 0.3 });
  const u = {
    uCut: { value: new THREE.Vector4(c.neck, c.low ?? -9, c.arm, c.leg) },
    uA: { value: new THREE.Color(c.color) },
    uB: { value: new THREE.Color(c.color2 ?? "#ffffff") },
    uRib: { value: new THREE.Color(c.rib ?? c.color) },
    uPat: { value: c.pattern ?? 0 },
    uSnaps: { value: c.snaps ? 1 : 0 },
    uBig: { value: 1 / (0.045 + tall * 0.03) },
    uAt: { value: new THREE.Vector4(...at) },
    uGrain: { value: grain() },
    uArm: { value: arm },
    uRound: { value: round },
    uLeg: { value: leg },
    uSit: { value: new THREE.Vector4() },
    uFold: { value: new THREE.Vector4((c.folds ?? 0) * (draped ? 0.22 : 1), c.hood ? 1 : 0, c.sneaker ? 1 : 0, c.band ? 1 : 0) },
  };
  m.userData.u = u;
  m.customProgramCacheKey = () => (draped ? "draped" : "cloth");
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aAt; attribute vec3 aRest; varying vec4 vAt; varying vec3 vRest; varying vec3 vRestN;" + (draped ? SIT : ""))
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvAt = aAt; vRest = aRest; vRestN = normal;")
      .replace("#include <beginnormal_vertex>", draped ? "float sat = sitting(); vec3 objectNormal = mix( normal, aSitN, sat );" : "#include <beginnormal_vertex>")
      .replace("#include <begin_vertex>", draped ? "vec3 transformed = mix( position, aSit, sat );" : "#include <begin_vertex>");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec4 vAt; varying vec3 vRest; varying vec3 vRestN; uniform vec4 uCut, uAt; uniform vec3 uA, uB, uRib; uniform float uPat, uSnaps, uBig; uniform sampler2D uGrain; uniform vec4 uArm[3], uLeg[3], uFold; uniform float uRound;
// a sleeve or a leg unrolled flat, so that a printed motif keeps its shape all the way round
vec2 unroll( vec4 o, vec4 e, float from ) { vec3 d = normalize( e.xyz - o.xyz ), p = vec3( abs( vRest.x ), vRest.yz ) - o.xyz; float a = dot( p, d ); p -= a * d; vec3 f = normalize( vec3( 0., 0., 1. ) - d * d.z ); return vec2( atan( dot( p, cross( d, f ) ), dot( p, f ) ) * o.w, a + from ); }
// cloth folds: broad round tops with narrow valleys between them
float dip; // how deep in the valleys, for shade
float fold( float x, float k ) {
	float q = sin( x * .5 ), v = 1. - min( 1., sqrt( q * q + .035 ) ), id = floor( x / 6.2831853 );
	k *= .75; dip += k * v * v * .8;
	// no two folds are the same height, and all of them start from the same valley floor
	return k * ( .35 + .9 * fract( sin( id * 12.9898 + 4.1 ) * 43758.5453 ) ) * q * q * ( 1.6 - .6 * q * q );
}
float rag( float a, float b ) { return texture2D( uGrain, vec2( a, b ), 1. ).r; }
float wave( float x ) { float s = .5 + .5 * sin( x ); return s * s * ( 3. - 2. * s ); }
// the angle round a bent limb, and the way along it in limb widths, with no jump at the joint
vec2 around( vec4 j[3] ) {
	vec3 a = j[0].xyz, all = j[2].xyz - a, d = normalize( all ), p = vec3( abs( vRest.x ), vRest.yz );
	float y = dot( p - a, d ), m = dot( j[1].xyz - a, d );
	p -= y < m ? mix( a, j[1].xyz, y / m ) : mix( j[1].xyz, j[2].xyz, ( y - m ) / ( length( all ) - m ) );
	vec3 f = normalize( vec3( 0., 0., 1. ) - d * d.z );
	return vec2( atan( dot( p, cross( d, f ) ), dot( p, f ) ), y / j[0].w );
}
// folds: rings where a limb bends or the cloth gathers above a cuff, long drapes and pulls on the body
float folds() {
	float h = 0., k; dip = 0.;
	if ( vAt.y > .1 ) {
		vec2 w = around( uArm );
		float s = vRest.x > 0. ? 0. : 2.3, a = w.x + s, y = w.y;
		float wob = 3.2 * rag( cos( a ) * .11 + s, y * .06 ) + 1.6 * sin( a + .6 ) + .8 * sin( 2. * a + 1.9 + y * .7 );
		float at = .16 + .8 * exp( - pow( ( vAt.y - 1.02 ) * 3., 2. ) ) + .85 * smoothstep( 1.25, 1.75, vAt.y ) + .55 * exp( - pow( ( vAt.y - .3 ) * 5., 2. ) );
		k = smoothstep( .12, .5, vAt.y );
		h = fold( y * 5.2 + 1.7 * wob, k * at * smoothstep( .15, .75, rag( cos( a ) * .13 + y * .09, sin( a ) * .13 + s ) * 1.5 - .1 ) );
		h += fold( y * 11. + 2.6 * wob + 2. * a, .35 * k * at * wave( a * 2. + y ) );
	} else if ( vAt.z > .05 ) {
		vec2 w = around( uLeg );
		float s = vRest.x > 0. ? .4 : 2.9, a = w.x + s, y = w.y;
		float wob = 3. * rag( cos( a ) * .1 + s, y * .05 ) + 1.5 * sin( a + .3 ) + .7 * sin( 2. * a + y * .5 );
		float back = .5 - .5 * cos( w.x );
		float at = .07 + ( .3 + .5 * back ) * exp( - pow( ( vAt.z - 1. ) * 3.6, 2. ) ) + 1. * smoothstep( 1.4, 1.85, vAt.z ) + .6 * exp( - pow( ( vAt.z - .1 ) * 6., 2. ) );
		h = fold( y * 6. + 1.8 * wob, at * smoothstep( .2, .8, rag( cos( a ) * .12 + y * .08, sin( a ) * .12 + s ) * 1.5 - .1 ) );
		h += fold( y * 13. + 2.4 * wob + 2. * a, .25 * at * wave( a * 2. + y ) );
		// pulls that fan out from the top of the legs
		h += fold( y * 9. - 5. * abs( w.x ) + 2. * wob, .45 * exp( - pow( ( vAt.z - .12 ) * 7., 2. ) ) * ( 1. - back ) );
		h += .16 * wave( 2. * a + y * .4 ) * smoothstep( .2, .5, vAt.z );
	} else {
		float a = atan( vRest.x, vRest.z - uAt.z ), u = vAt.x;
		float n1 = rag( cos( a ) * .16 + .3, u * .16 + sin( a ) * .16 ), n2 = rag( u * .3 + .7, a * .11 );
		// drapes that start below the chest and deepen towards the hem
		k = 1. - smoothstep( .72, .95, abs( vRest.x ) / uArm[0].x );
		h = fold( 9. * a + 5. * n1 + 1.6 * sin( u * 3.4 + 1. ), 1.2 * k * smoothstep( .85, .1, u ) * smoothstep( .25, .65, n2 * 1.3 ) );
		// slack that gathers over a ribbed band
		float g = u + .05 * sin( a * 3. + 1. ) + .16 * n1;
		h += fold( g * 58. + 2. * sin( 2. * a + .8 ), .85 * k * exp( - pow( ( u - uCut.y - .15 ) * 7.5, 2. ) ) * uFold.w * smoothstep( .25, .8, rag( a * .21, u * .2 + .4 ) * 1.4 ) );
		// pulls from the armpits across the chest, and between the shoulders
		float side = smoothstep( .35, 1., abs( a ) ) * smoothstep( 2.9, 2.2, abs( a ) );
		h += fold( u * 30. - abs( a ) * 9. + 5. * n1, .5 * k * smoothstep( .34, .62, u ) * smoothstep( 1., .8, u ) * side );
		h += fold( u * 24. + abs( a ) * 6. + 6. * n1, .4 * k * smoothstep( .1, .3, u ) * smoothstep( .62, .4, u ) * smoothstep( .3, .6, n2 ) );
	}
	return h;
}
float clothBump, clothShade; vec4 weave( vec3 p, float k ) { vec3 w = pow( abs( normalize( vRestN ) ), vec3( 4. ) ); w /= w.x + w.y + w.z; return texture2D( uGrain, p.zy * k, 1.2 ) * w.x + texture2D( uGrain, p.xz * k, 1.2 ) * w.y + texture2D( uGrain, p.xy * k, 1.2 ) * w.z; }`,
      )
      .replace(
        "#include <map_fragment>",
        `
${EDGE}
	bool collar = vAt.y < .3 && vAt.x > .7;
	float hemW = ( collar ? .04 : .055 ) * torso;
	bool flatHem = uFold.x > 0. && uFold.w < .5 && ! collar;
	if ( flatHem ) hemW *= .42;
	float hem = 1. - smoothstep( hemW * .92, hemW, ln );
	vec3 col = uA;
	vec2 q = vec2( vRest.x, vRest.y ) * uBig;
	if ( uPat > .5 && uPat < 1.5 ) {
		float s = vAt.y > .3 ? vAt.y * armLen * uBig : ( vAt.z > .3 ? vAt.z * legLen * uBig : q.y );
		float f = fwidth( s * 2. );
		float t = abs( fract( s * 2. ) - .5 );
		col = mix( uA, uB, smoothstep( .27 + f, .27 - f, t ) );
	} else if ( uPat > 1.5 && uPat < 3.5 ) {
		q.x = atan( vRest.x, vRest.z - uAt.z ) * uRound * uBig;
		if ( vAt.y > .25 ) q = ( vAt.y < 1. ? unroll( uArm[0], uArm[1], 0. ) : unroll( uArm[1], uArm[2], distance( uArm[0].xyz, uArm[1].xyz ) ) ) * uBig;
		else if ( vAt.z > .2 ) q = ( vAt.z < 1. ? unroll( uLeg[0], uLeg[1], 0. ) : unroll( uLeg[1], uLeg[2], distance( uLeg[0].xyz, uLeg[1].xyz ) ) ) * uBig;
		vec2 c = q * 1.9; c.x += mod( floor( c.y ), 2. ) * .5;
		vec2 id = floor( c ); vec2 o = fract( c ) - .5;
		float an = fract( sin( dot( id, vec2( 12.9, 78.2 ) ) ) * 43758. ) * 6.28;
		o = mat2( cos( an ), - sin( an ), sin( an ), cos( an ) ) * o;
		float r = length( o ), th = atan( o.y, o.x );
		float star = uPat > 2.5 ? .13 + .075 * cos( th * 5. ) : .15;
		float f = length( fwidth( vRest ) ) * uBig * 1.9 + .01;
		col = mix( uA, uB, smoothstep( star + f, star - f, r ) );
	} else if ( uPat > 3.5 ) {
		float d = weave( vRest, 60. ).b; float e = weave( vRest, 2.5 ).r;
		col = mix( uA, uB, .1 + .28 * d + .22 * smoothstep( .3, .8, e ) * smoothstep( .75, .1, abs( vAt.z - .75 ) ) );
	}
	col = mix( col, uRib, hem );
	vec4 wv = weave( vRest, 26. );
	vec4 wide = weave( vRest, 5. );
	float ra = atan( vRest.x, vRest.z - uAt.z ) * 70.; float ribs = flatHem ? 0. : hem * ( .5 + .5 * sin( ra ) ) * ( 1. - smoothstep( .6, 1.8, fwidth( ra ) ) );
	clothBump = wv.a * .00014 + wv.b * .00018 + ribs * .0005 + ( wide.r ) * mix( .006, .0016, step( .0001, uFold.x ) ) - ( uFold.x > 0. ? 0. : smoothstep( max( .0016, fwidth( ln ) * 1.6 ), .0, abs( ln - hemW ) ) * .0009 );
	if ( uFold.x > 0. ) col *= 1. - .28 * smoothstep( max( .0014, fwidth( ln ) * 1.5 ), .0, abs( ln - hemW ) );
	float crease = 0.;
	if ( uFold.x > 0. ) {
		float flatter = 1. - .85 * smoothstep( hemW * 2.6, hemW * .8, ln );
		crease = folds() * flatter; dip *= flatter;
		clothBump += crease * uFold.x;
		// the seam where a sleeve is sewn on, and down the side of a leg
		float sm = 9.;
		if ( vAt.x > .55 && uCut.z > .5 ) sm = abs( abs( vRest.x ) - uArm[0].x * ( .9 + .35 * max( 0., vAt.x - .8 ) ) );
		if ( vAt.z > .05 && uPat > 3.5 ) sm = abs( abs( around( uLeg ).x ) - 1.62 ) * uLeg[0].w;
		float sf = max( .0016, fwidth( sm ) * 1.5 );
		if ( sf < .006 ) { col *= 1. - .3 * smoothstep( sf, 0., sm ) * ( vAt.z > .05 ? 1. : smoothstep( .7, .78, vAt.x ) ); }
		// yarns of two shades, as in a sweatshirt
		if ( uPat < .5 ) { float fl = weave( vRest, 70. ).b, f2 = weave( vRest, 9. ).g; col *= .9 + .22 * fl + .1 * ( f2 - .5 ); }
		else if ( uPat > 3.5 ) {
			// worn paler on the thighs and along the folds
			float wx = around( uLeg ).x;
			col = mix( col, uB, .5 * exp( - pow( ( vAt.z - .5 ) * 2.4, 2. ) ) * smoothstep( .1, .9, cos( wx ) ) * ( .6 + .5 * wide.r ) + .22 * smoothstep( .35, .9, crease ) );
		}
	}
	if ( uFold.y > .5 && vRest.z > uAt.z && vAt.y < .1 ) {
		// the front pocket, with its slanted openings
		float px = abs( vRest.x ) / torso, py = vAt.x;
		float side = mix( .3, .17, smoothstep( .27, .43, py ) );
		float d = min( min( side - px, .43 - py ) , py - .13 ) * torso;
		float soft = max( .0022, fwidth( d ) * 1.5 );
		clothBump += smoothstep( - soft, soft, d ) * .002;
		float open = smoothstep( .27, .29, py ) * smoothstep( .43, .42, py ) * smoothstep( .004, .0, abs( side * torso - px * torso ) );
		col *= 1. - .35 * open;
		clothBump -= smoothstep( .0011, 0., abs( d - .009 ) ) * .0006;
	}
	float snap = 0.;
	if ( uSnaps > .5 && vRest.z > uAt.z ) {
		float line = vRest.x;
		snap = smoothstep( .0009, 0., abs( abs( line ) - torso * .045 ) );
		clothBump += smoothstep( torso * .046, torso * .044, abs( line ) ) * .0012;
		float yy = ( vAt.x * torso ) / ( torso * .17 );
		vec2 s2 = vec2( line, ( fract( yy ) - .5 ) * torso * .17 );
		float r = length( s2 );
		float k = smoothstep( torso * .026, torso * .023, r ) * step( vAt.x, uCut.x - .06 );
		col = mix( col, vec3( .86, .85, .82 ), k ); clothBump += k * .0014;
	}
	col *= .9 + .16 * wv.b;
	diffuseColor.rgb = col * ( 1. - snap * .25 );
	clothShade = mix( .75, 1., smoothstep( 0., .004, ln ) );
	if ( uFold.x > 0. ) clothShade *= 1. - .3 * min( 1., dip );
	if ( ! gl_FrontFacing ) { diffuseColor.rgb *= .66; }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
	{
		vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition );
		// in the crease of a bent arm or leg the smoothed normal can point into the body: use the real one
		vec3 flatN = normalize( cross( dx, dy ) );
		normal = normalize( mix( flatN, normal, smoothstep( .1, .6, dot( flatN, normal ) ) ) );
		vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx );
		float det = dot( dx, r1 ) * faceDirection;
		// where a bend squeezes the cloth, or it is far away, the weave must not turn into black cracks
		float seen = length( dx ) + length( dy ), real = length( dFdx( vRest ) ) + length( dFdy( vRest ) );
		float keepBump = clamp( 1.6 * seen / max( real, 1e-7 ) - .5, 0., 1. );
		vec3 gr = sign( det ) * ( dFdx( clothBump ) * r1 + dFdy( clothBump ) * r2 );
		float most = length( gr ), cap = abs( det ) * .9;
		normal = normalize( abs( det ) * normal - gr * keepBump * min( 1., cap / max( most, 1e-12 ) ) );
	}`,
      )
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= clothShade; reflectedLight.directDiffuse *= clothShade;");
  };
  return m;
}
