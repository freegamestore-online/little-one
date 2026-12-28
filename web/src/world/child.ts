import { mat as plain } from "./mats";
import * as THREE from "three";
import { joint, shape, type Data, type Genes } from "./shape";
import { lean, run, smooth, type Smooth } from "./smooth";
import { skin, tone, type U } from "./skin";
import "./tune";
import { ball, eye } from "./eyes";
import { cloth, coords, type Cut } from "./cloth";
import type { Draped } from "./drape";
import { Brows, grow, type Cut2 } from "./hair";

export type V3 = [number, number, number];
export type Face = Record<string, number>;
export interface Look {
  genes: Genes;
  melanin: number;
  iris: string;
  iris2: string;
  hair: string;
}

/** The parts of the shape that never change with age, worked out once. */
export interface Kit {
  d: Data;
  body: Smooth;
  tights: Smooth;
  lashes: Smooth;
  teeth: Smooth;
  tongue: Smooth;
  live: Uint32Array; // smooth points that move with the face
  liveTris: number;
  liveDraw: number;
  draped?: Draped[]; // teenagers' clothes with their folds, when those have come
  units: { name: string; i: Uint16Array; d: Int16Array }[];
  lids: { up: number[]; low: number[] }[]; // left, right
}

const isHead = (d: Data, i: number) => {
  let s = 0;
  for (let k = 0; k < 4; k++) if (d.si[i * 4 + k] === 6 || d.si[i * 4 + k] === 5) s += d.sw[i * 4 + k]!;
  return s > 40;
};

export function kit(d: Data, fine = true): Kit {
  // The head first, so that only the start of the buffers changes when the face does.
  const b = d.parts.body!;
  const heads: number[] = [], rest: number[] = [];
  for (let f = 0; f < b.q.length; f += 4) {
    const q = [b.q[f]!, b.q[f + 1]!, b.q[f + 2]!, b.q[f + 3]!];
    (q.some((r) => isHead(d, b.v[r]!)) ? heads : rest).push(...q);
  }
  const body = smooth({ v: b.v, uv: b.uv, q: Uint16Array.from([...heads, ...rest]) }, fine);
  const units: Kit["units"] = [];
  const moved = new Uint8Array(d.k);
  for (const [n, s] of Object.entries(d.sparse)) {
    if (!n.startsWith("u:")) continue;
    units.push({ name: n.slice(2), i: s.i, d: s.d });
    for (const i of s.i) if (i < d.k) moved[i] = 1;
  }
  const live: number[] = [];
  for (let i = 0; i < body.n; i++) {
    for (let k = body.start[i]!; k < body.start[i + 1]!; k++)
      if (moved[body.from[k]!]) {
        live.push(i);
        break;
      }
  }
  const on = new Uint8Array(body.n);
  for (const i of live) on[i] = 1;
  let liveTris = 0;
  let liveDraw = 0;
  for (let t = 0; t < body.index.length; t++) {
    const r = body.index[t]!;
    if (on[body.of[r]!]) {
      liveTris = t - (t % 3) + 3;
      if (r > liveDraw) liveDraw = r;
    }
  }
  // The rims of the eyelids: the points that touch the eyeball and close over it.
  const lids = (["l", "r"] as const).map((side) => {
    const s = d.sparse[`u:eyeBlink${side === "l" ? "Left" : "Right"}`]!;
    const [a, z] = d.eyes[side];
    const c = [0, 0, 0];
    for (let i = a; i <= z; i++) for (let k = 0; k < 3; k++) c[k]! += d.base[i * 3 + k]! / (z - a + 1);
    let r = 0;
    for (let i = a; i <= z; i++) r = Math.max(r, Math.abs(d.base[i * 3]! - c[0]!));
    const up: number[] = [], low: number[] = [];
    s.i.forEach((i) => {
      if (i >= 13380) return;
      const p = [0, 1, 2].map((k) => (d.base[i * 3 + k]! - c[k]!) / r);
      const far = Math.hypot(p[0]!, p[1]!, p[2]!);
      if (far < 1.1 && p[2]! > 0.35) (p[1]! > -0.02 ? up : low).push(i);
    });
    return { up, low };
  });
  return {
    d,
    body,
    tights: smooth(d.parts.tights!, fine),
    lashes: smooth(d.parts.lashes!, true),
    teeth: smooth(d.parts.teeth!, fine),
    tongue: smooth(d.parts.tongue!, false),
    live: Uint32Array.from(live),
    liveTris,
    liveDraw: liveDraw + 1,
    units,
    lids,
  };
}

function skinning(d: Data, s: Smooth): [Uint16Array, Float32Array] {
  const si = new Uint16Array(s.r * 4), sw = new Float32Array(s.r * 4);
  const pi = new Uint16Array(s.n * 4), pw = new Float32Array(s.n * 4);
  const acc = new Float32Array(d.bones.length);
  for (let i = 0; i < s.n; i++) {
    acc.fill(0);
    for (let k = s.start[i]!; k < s.start[i + 1]!; k++) {
      const j = s.from[k]!;
      for (let c = 0; c < 4; c++) acc[d.si[j * 4 + c]!]! += d.sw[j * 4 + c]! * s.w[k]!;
    }
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      let b = 0;
      for (let k = 1; k < acc.length; k++) if (acc[k]! > acc[b]!) b = k;
      pi[i * 4 + c] = b;
      pw[i * 4 + c] = acc[b]!;
      sum += acc[b]!;
      acc[b] = 0;
    }
    for (let c = 0; c < 4; c++) pw[i * 4 + c]! /= sum || 1;
  }
  for (let r = 0; r < s.r; r++)
    for (let c = 0; c < 4; c++) {
      si[r * 4 + c] = pi[s.of[r]! * 4 + c]!;
      sw[r * 4 + c] = pw[s.of[r]! * 4 + c]!;
    }
  return [si, sw];
}

export function geometry(d: Data, s: Smooth, p: Float32Array, nrm: Float32Array, skinned = true): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const P = new Float32Array(s.r * 3), N = new Float32Array(s.r * 3);
  spread(s, p, P, s.r);
  spread(s, nrm, N, s.r);
  g.setAttribute("position", new THREE.BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  if (skinned) {
    const [si, sw] = skinning(d, s);
    g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  }
  g.setIndex(new THREE.BufferAttribute(s.index, 1));
  return g;
}
const spread = (s: Smooth, a: Float32Array, out: Float32Array, n: number) => {
  for (let r = 0; r < n; r++) {
    const i = s.of[r]! * 3;
    out[r * 3] = a[i]!;
    out[r * 3 + 1] = a[i + 1]!;
    out[r * 3 + 2] = a[i + 2]!;
  }
};

export class Child {
  root = new THREE.Group();
  bones: Record<string, THREE.Bone> = {};
  skeleton: THREE.Skeleton;
  rest: Float32Array;
  age: number;
  /** Lengths and landmarks that poses and rooms need. */
  size: { height: number; eye: number; between: number; headTop: number };
  skinU: U;
  eyes: { mesh: THREE.Mesh; u: Record<string, THREE.IUniform>; c: V3; r: number }[] = [];
  body: THREE.SkinnedMesh;
  clothes: THREE.SkinnedMesh[] = [];
  private now: Float32Array;
  private sp: Float32Array;
  private sn: Float32Array;
  private last = "";
  private scale: number;
  private extra: { s: Smooth; p: Float32Array<ArrayBuffer>; n: Float32Array<ArrayBuffer>; mesh: THREE.SkinnedMesh }[] = [];
  private where?: ReturnType<typeof coords>;
  private lidGain = [1, 1];
  private apart = [0.09, -0.09];
  gaze = new THREE.Vector2();
  brows?: Brows;
  hair?: THREE.Mesh;

  constructor(
    public kit: Kit,
    age: number,
    public look: Look,
  ) {
    const { d, body: s } = kit;
    this.age = age;
    const p = (this.rest = shape(d, age, look.genes));
    this.now = p.slice();
    const at = (b: string, tail = false) => joint(d, p, b, tail);
    d.bones.forEach((b, i) => {
      const o = new THREE.Bone();
      o.name = b;
      this.bones[b] = o;
      const h = at(b);
      const par = d.parent[i]!;
      const ph = par < 0 ? [0, 0, 0] : at(d.bones[par]!);
      o.position.set(h[0] - ph[0]!, h[1] - ph[1]!, h[2] - ph[2]!);
      if (par < 0) this.root.add(o);
    });
    d.bones.forEach((b, i) => d.parent[i]! >= 0 && this.bones[d.bones[d.parent[i]!]!]!.add(this.bones[b]!));
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(d.bones.map((b) => this.bones[b]!));

    // eyes
    const cs = (["l", "r"] as const).map((k) => {
      const [a, z] = d.eyes[k];
      const c: V3 = [0, 0, 0];
      for (let i = a; i <= z; i++) for (let x = 0; x < 3; x++) c[x]! += p[i * 3 + x]! / (z - a + 1);
      let r = 0;
      for (let i = a; i <= z; i++) r = Math.max(r, Math.abs(p[i * 3]! - c[0]));
      return { c, r };
    });
    const between = Math.hypot(cs[0]!.c[0] - cs[1]!.c[0], cs[0]!.c[1] - cs[1]!.c[1]);
    this.scale = (between / 0.0617) * d.scale; // the shapes were drawn on a face with eyes this far apart
    const young = Math.max(0, Math.min(1, 1 - age / 12));

    // skin
    this.fit();
    this.sp = run(s, this.now);
    this.sn = lean(s, this.sp);
    const g = geometry(d, s, this.sp, this.sn);
    const mk = new Uint8Array(s.r * 4), mk2 = new Uint8Array(s.r * 4);
    const pm = new Float32Array(s.n * 8);
    for (let i = 0; i < s.n; i++) for (let k = s.start[i]!; k < s.start[i + 1]!; k++) for (let c = 0; c < 8; c++) pm[i * 8 + c]! += d.mk[s.from[k]! * 8 + c]! * s.w[k]!;
    for (let r = 0; r < s.r; r++)
      for (let c = 0; c < 4; c++) {
        mk[r * 4 + c] = Math.max(0, Math.min(255, pm[s.of[r]! * 8 + c]!));
        mk2[r * 4 + c] = Math.max(0, Math.min(255, pm[s.of[r]! * 8 + 4 + c]!));
      }
    g.setAttribute("aMk", new THREE.BufferAttribute(mk, 4, true));
    g.setAttribute("aMk2", new THREE.BufferAttribute(mk2, 4, true));
    g.setAttribute("aUv", new THREE.BufferAttribute(s.uv, 2));
    g.setAttribute("aRest", new THREE.BufferAttribute((g.attributes.position!.array as Float32Array).slice(), 3));
    const sk = skin();
    this.skinU = sk.u;
    sk.u.uTone!.value = tone(look.melanin * (0.8 + 0.2 * Math.min(1, age)));
    sk.u.uMel!.value = look.melanin;
    sk.u.uYoung!.value = young;
    const teen = Math.max(0, Math.min(1, (age - 10) / 3));
    sk.u.uSpots!.value = 0.28 * teen * (1 - Math.max(0, age - 16) * 0.35);
    sk.u.uFreck!.value = 0.45 * Math.min(1, age / 6) * Math.max(0, 1 - look.melanin * 3);
    sk.u.uHair!.value = new THREE.Color(look.hair);
    sk.u.uTeen!.value = teen;
    sk.u.uBeard!.value = look.genes.male * Math.max(0, Math.min(1, (age - 14) / 4)) * 0.7;
    (sk.u.uFace!.value as THREE.Vector4).set(0, (cs[0]!.c[1] + cs[1]!.c[1]) / 2, cs[0]!.c[2], between);
    this.body = this.wear(g, sk.mat);
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    (g.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);

    // mouth
    const inside = new THREE.MeshPhysicalMaterial({ color: "#a8484a", roughness: 0.3 });
    this.more(kit.tongue, inside);
    if (age > 0.6) {
      // the front teeth come first, and the back of the mouth is in the dark
      const m = new THREE.MeshPhysicalMaterial({ color: "#e3dacb", roughness: 0.3 });
      const far = [0, 0, 0];
      const q = kit.teeth;
      const tp = run(q, this.now);
      far[2] = -1e9;
      for (let i = 0; i < q.n; i++) far[2] = Math.max(far[2]!, tp[i * 3 + 2]!);
      const wide = between * (age < 1 ? 0.1 : age < 1.5 ? 0.17 : age < 2.5 ? 0.28 : 1);
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uMouth = { value: new THREE.Vector3(wide, far[2]!, between) };
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vT;").replace("#include <uv_vertex>", "vT = position;");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vT; uniform vec3 uMouth;")
          .replace("#include <map_fragment>", "if ( abs( vT.x ) > uMouth.x ) discard;\n\tdiffuseColor.rgb *= mix( .03, .95, smoothstep( - .42, - .05, ( vT.z - uMouth.y ) / uMouth.z ) );")
          .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= .6; reflectedLight.directSpecular *= .3; reflectedLight.indirectSpecular *= .2;");
      };
      this.more(kit.teeth, m);
    }

    // eyes
    const eg = ball();
    cs.forEach(({ c, r }, i) => {
      const e = eye();
      e.u.uTurn = { value: new THREE.Matrix3() };
      const m = new THREE.Mesh(eg, e.mat);
      const h = at("head");
      m.position.set(c[0] - h[0], c[1] - h[1], c[2] - h[2]);
      m.scale.setScalar(r * 0.985);
      e.u.uIris!.value = new THREE.Color(look.iris);
      e.u.uIris2!.value = new THREE.Color(look.iris2);
      const old = Math.max(0, Math.min(1, (age - 8) / 5));
      e.u.uSize!.value = 0.56 + 0.07 * Math.max(0, 1 - age / 5) - 0.035 * old;
      e.u.uDeep!.value = old;
      e.u.uBlue!.value = Math.max(0, 1 - age / 6);
      this.bones.head!.add(m);
      this.eyes.push({ mesh: m, u: e.u, c, r });
      void i;
    });
    this.lashes(age);
    const top = at("head", true);
    this.size = { height: this.tall(), eye: cs[0]!.c[1], between, headTop: top[1] };
    this.blinkFit();
    this.express({}, true);
    this.brows = new Brows(this);
  }

  /** A new haircut, or hair that has grown. */
  comb(cut: Cut2) {
    if (this.hair) {
      this.hair.removeFromParent();
      this.hair.geometry.dispose();
    }
    this.hair = grow(this, cut);
    this.bones.head!.add(this.hair);
    this.skinU.uFuzz!.value = cut.style === "fuzz" ? 0.5 : cut.style === "wisps" ? 0.5 : cut.style === "short" ? 0.85 : 0.97;
  }

  private tall() {
    let hi = 0;
    for (let i = 0; i < 13380; i++) hi = Math.max(hi, this.rest[i * 3 + 1]!);
    return hi;
  }

  private wear(g: THREE.BufferGeometry, m: THREE.Material): THREE.SkinnedMesh {
    const o = new THREE.SkinnedMesh(g, m);
    o.bind(this.skeleton, new THREE.Matrix4());
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    this.root.add(o);
    return o;
  }

  private more(s: Smooth, m: THREE.Material) {
    const p = run(s, this.now), n = lean(s, p);
    const mesh = this.wear(geometry(this.kit.d, s, p, n), m);
    mesh.castShadow = false;
    this.extra.push({ s, p: p as Float32Array<ArrayBuffer>, n: n as Float32Array<ArrayBuffer>, mesh });
    return mesh;
  }

  /** Eyelashes: hairs drawn on thin strips that follow the lids. */
  private lashes(age: number) {
    const s = this.kit.lashes;
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.look.hair).multiplyScalar(0.35), roughness: 0.6, side: THREE.DoubleSide, alphaToCoverage: true, transparent: false });
    const len = Math.min(1, 0.6 + age / 6) + 0.12 * Math.max(0, Math.min(1, (age - 8) / 5)) * (1 - this.look.genes.male * 0.7);
    const mesh = this.more(s, mat);
    const a = new Float32Array(s.r * 3);
    const p = run(s, this.rest);
    for (let r = 0; r < s.r; r++) {
      const i = s.of[r]! * 3;
      const e = this.eyes[p[i]! > 0 ? 0 : 1]!;
      const x = (p[i]! - e.c[0]) / e.r, y = (p[i + 1]! - e.c[1]) / e.r, z = (p[i + 2]! - e.c[2]) / e.r;
      a[r * 3] = Math.atan2(x, z);
      a[r * 3 + 1] = Math.hypot(x, y, z);
      a[r * 3 + 2] = s.uv[r * 2 + 1]!;
    }
    // each strip runs from the lid (0) to the tips (1)
    const group = new Map<number, number>(); // joined triangles belong to one strip
    const up = Uint32Array.from({ length: s.n }, (_, i) => i);
    const top = (i: number): number => (up[i] === i ? i : (up[i] = top(up[i]!)));
    for (let t = 0; t < s.index.length; t += 3) for (const q of [1, 2]) up[top(s.of[s.index[t + q]!]!)] = top(s.of[s.index[t]!]!);
    const strips: number[][] = [];
    for (let r = 0; r < s.r; r++) {
      const k = top(s.of[r]!);
      if (!group.has(k)) group.set(k, strips.push([]) - 1);
      strips[group.get(k)!]!.push(r);
    }
    for (const st of strips) {
      let yy = 0;
      const lo = new Array(24).fill(9), hi = new Array(24).fill(0);
      let a0 = 9, a1 = -9;
      for (const r of st) ((a0 = Math.min(a0, a[r * 3]!)), (a1 = Math.max(a1, a[r * 3]!)), (yy += p[s.of[r]! * 3 + 1]! - this.eyes[0]!.c[1]));
      const bin = (r: number) => Math.min(23, Math.floor(((a[r * 3]! - a0) / (a1 - a0 + 1e-6)) * 24));
      for (const r of st) for (const b of [bin(r) - 1, bin(r), bin(r) + 1]) if (b >= 0 && b < 24) ((lo[b] = Math.min(lo[b], a[r * 3 + 1]!)), (hi[b] = Math.max(hi[b], a[r * 3 + 1]!)));
      for (const r of st) ((a[r * 3 + 1] = (a[r * 3 + 1]! - lo[bin(r)]) / Math.max(0.05, hi[bin(r)] - lo[bin(r)])), (a[r * 3 + 2] = yy > 0 ? 1 : 0));
    }
    mesh.geometry.setAttribute("aLash", new THREE.BufferAttribute(a, 3));
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aLash; varying vec3 vLash;").replace("#include <uv_vertex>", "vLash = aLash;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLash;\nfloat hsh( float n ) { return fract( sin( n * 91.7 ) * 4375.5 ); }").replace(
        "#include <map_fragment>",
        `
	float t = clamp( vLash.y, 0., 1. );
	float cover = 0.;
	for ( int k = 0; k < 2; k ++ ) {
		float n = mix( 14., 24., vLash.z ) * ( k == 0 ? 1. : .73 );
		float u = vLash.x * n + float( k ) * .4 + t * t * .5 * sign( vLash.x );
		float id = floor( u );
		float reach = ( .55 + .45 * hsh( id + float( k ) * 40. ) ) * ${len.toFixed(2)} * mix( .45, 1., vLash.z );
		float w = mix( .1, .17, vLash.z ) * ( 1. - t / reach );
		float dd = abs( fract( u ) - .5 - ( hsh( id * 3. ) - .5 ) * .4 * t );
		float aa = fwidth( u );
		cover = max( cover, step( t, reach ) * clamp( ( w - dd ) / max( aa, .001 ) + .5, 0., 1. ) * min( 1., w / max( aa, .001 ) * 2.4 ) );
	}
	diffuseColor.a *= cover;
	if ( cover < .08 ) discard;`,
      );
    };
  }

  /** Clothes are cut from one close-fitting shape: where it ends at the neck, arms, waist and legs. */
  private hoods: THREE.SkinnedMesh[] = [];
  dress(cuts: Cut[]) {
    for (const c of this.clothes) {
      this.root.remove(c);
      c.geometry.dispose();
      (c.material as THREE.Material).dispose();
    }
    for (const o of this.hoods.splice(0)) {
      this.root.remove(o);
      o.geometry.dispose();
      for (const m of o.material as THREE.Material[]) m.dispose();
    }
    this.clothes = cuts.map((c) => {
      const { geo, mat, shade, hood } = cloth(this.kit, this.rest, c, this.size.height, this.age);
      const m = this.wear(geo, mat);
      m.customDepthMaterial = shade;
      if (hood) {
        const o = this.wear(hood, plain("fur", c.color, { sheen: 0.4, side: THREE.DoubleSide }));
        o.material = [o.material as THREE.Material, plain("matt", "#e9e6df")];
        this.hoods.push(o);
      }
      return m;
    });
    // skin that is well inside a garment is never drawn, so that it cannot show through
    const { body: s } = this.kit;
    const { coord } = (this.where ??= coords(this.kit, this.rest, s, run(s, this.rest)));
    const inside = (r: number) => {
      const i = s.of[r]! * 4, u = coord[i]!, a = coord[i + 1]!, l = coord[i + 2]!;
      return cuts.some((c) => (a > -0.5 ? !c.from && a < c.arm - 0.3 : l > -0.5 ? l < c.leg - 0.3 && c.leg > 0.2 && l > (c.from ?? -9) + 0.2 : !c.from && u < c.neck - (this.age < 11 ? 0.24 : 0.15) && u > (c.low ?? -9) + 0.05));
    };
    const keep: number[] = [];
    for (let t = 0; t < s.index.length; t += 3) if (!(inside(s.index[t]!) && inside(s.index[t + 1]!) && inside(s.index[t + 2]!))) keep.push(s.index[t]!, s.index[t + 1]!, s.index[t + 2]!);
    this.body.geometry.setIndex(keep);
  }

  /** Sleeves and trouser legs crease where a limb is bent. */
  crease() {
    if (this.age < 11) return;
    const S = THREE.MathUtils.smoothstep, bend = (b: string) => 2 * Math.acos(Math.min(1, Math.abs(this.bones[b]!.quaternion.w)));
    const [a, b, c, e] = [S(bend("lowerarm_l"), 0.45, 0.68), S(bend("lowerarm_r"), 0.45, 0.68), S(bend("thigh_l"), 0.2, 1.15), S(bend("thigh_r"), 0.2, 1.15)];
    for (const m of this.clothes) (m.material as THREE.Material).userData.u?.uSit?.value.set(a, b, c, e);
  }

  /** Works out how far the lids must travel to close, since a baby's eyes are larger for the face. */
  private blinkFit() {
    const { d } = this.kit;
    (["Left", "Right"] as const).forEach((n, k) => {
      const s = d.sparse[`u:eyeBlink${n}`]!;
      const { up, low } = this.kit.lids[k]!;
      const p = this.rest;
      const xs = [...up, ...low].map((i) => p[i * 3]!);
      const eye = this.eyes[k]!;
      const off = ((Math.min(...xs) + Math.max(...xs)) / 2 - eye.c[0]) / eye.r;
      this.apart[k] = Math.asin(Math.max(-0.4, Math.min(0.4, off)));
      const mean = (l: number[]) => {
        const e = this.eyes[k]!;
        const mid = l.filter((i) => Math.abs(p[i * 3]! - e.c[0]) < e.r * 0.35);
        return mid;
      };
      const u = mean(up), l = mean(low);
      const uy = Math.min(...u.map((i) => p[i * 3 + 1]!));
      const ly = Math.max(...l.map((i) => p[i * 3 + 1]!));
      let most = 0;
      s.i.forEach((i, j) => u.includes(i) && (most = Math.max(most, -s.d[j * 3 + 1]!)));
      this.lidGain[k] = (uy - ly) / Math.max(1, most) / this.scale;
    });
  }

  private fit() {}

  /** Moves the face. Values are strengths of the 52 usual face movements. */
  express(f: Face, force = false) {
    let key = "";
    for (const k in f) if (Math.abs(f[k]!) > 0.002) key += k + Math.round(f[k]! * 250) + ",";
    if (key === this.last && !force) return;
    this.last = key;
    const { units, body: s, live, liveTris, liveDraw } = this.kit;
    const p = this.now, base = this.rest;
    p.set(base);
    for (const u of units) {
      let w = f[u.name] ?? 0;
      if (Math.abs(w) < 0.002) continue;
      if (u.name === "eyeBlinkLeft") w *= this.lidGain[0]!;
      if (u.name === "eyeBlinkRight") w *= this.lidGain[1]!;
      const k = w * this.scale;
      for (let j = 0; j < u.i.length; j++) {
        const i = u.i[j]! * 3;
        p[i]! += u.d[j * 3]! * k;
        p[i + 1]! += u.d[j * 3 + 1]! * k;
        p[i + 2]! += u.d[j * 3 + 2]! * k;
      }
    }
    // Lids slide over the eyeball, never through it.
    this.eyes.forEach((e, k) => {
      const names = this.kit.d.sparse[`u:eyeBlink${k ? "Right" : "Left"}`]!;
      for (const i0 of names.i) {
        if (i0 >= 13380 && (i0 < 13606 || i0 > 13606 + 400)) continue;
        const i = i0 * 3;
        const x = p[i]! - e.c[0], y = p[i + 1]! - e.c[1], z = p[i + 2]! - e.c[2];
        if (z < 0) continue;
        const r = Math.hypot(x, y, z);
        let lim = e.r * 1.035;
        if (i0 >= 13750) lim = Math.max(e.r * 1.05, Math.hypot(base[i]! - e.c[0], base[i + 1]! - e.c[1], base[i + 2]! - e.c[2])); // lashes stand out from the lid
        if (r < lim) {
          const m = lim / r;
          p[i] = e.c[0] + x * m;
          p[i + 1] = e.c[1] + y * m;
          p[i + 2] = e.c[2] + z * m;
        }
      }
      const { up, low } = this.kit.lids[k]!;
      const mid = (l: number[], pick: (...a: number[]) => number) => pick(...l.filter((i) => Math.abs(p[i * 3]! - e.c[0]) < e.r * 0.3).map((i) => (p[i * 3 + 1]! - e.c[1]) / e.r));
      e.u.uLid!.value = mid(up, Math.min);
      e.u.uLow!.value = mid(low, Math.max);
    });
    const sp = this.sp, sn = this.sn;
    for (const i of live) {
      let x = 0, y = 0, z = 0;
      for (let k = s.start[i]!; k < s.start[i + 1]!; k++) {
        const j = s.from[k]! * 3, w = s.w[k]!;
        x += p[j]! * w; y += p[j + 1]! * w; z += p[j + 2]! * w;
      }
      sp[i * 3] = x; sp[i * 3 + 1] = y; sp[i * 3 + 2] = z;
      sn[i * 3] = sn[i * 3 + 1] = sn[i * 3 + 2] = 0;
    }
    const { index, of } = s;
    for (let t = 0; t < liveTris; t += 3) {
      const a = of[index[t]!]! * 3, b = of[index[t + 1]!]! * 3, c = of[index[t + 2]!]! * 3;
      const ux = sp[b]! - sp[a]!, uy = sp[b + 1]! - sp[a + 1]!, uz = sp[b + 2]! - sp[a + 2]!;
      const wx = sp[c]! - sp[a]!, wy = sp[c + 1]! - sp[a + 1]!, wz = sp[c + 2]! - sp[a + 2]!;
      const x = (uy * wz - uz * wy) * 1e6, y = (uz * wx - ux * wz) * 1e6, z = (ux * wy - uy * wx) * 1e6;
      if (this.on[a / 3]) { sn[a]! += x; sn[a + 1]! += y; sn[a + 2]! += z; }
      if (this.on[b / 3]) { sn[b]! += x; sn[b + 1]! += y; sn[b + 2]! += z; }
      if (this.on[c / 3]) { sn[c]! += x; sn[c + 1]! += y; sn[c + 2]! += z; }
    }
    for (const i of live) {
      const l = Math.hypot(sn[i * 3]!, sn[i * 3 + 1]!, sn[i * 3 + 2]!) || 1;
      sn[i * 3]! /= l; sn[i * 3 + 1]! /= l; sn[i * 3 + 2]! /= l;
    }
    const put = (g: THREE.BufferGeometry, q: Smooth, pp: Float32Array, nn: Float32Array, n: number) => {
      const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute;
      spread(q, pp, P.array as Float32Array<ArrayBuffer>, n);
      spread(q, nn, N.array as Float32Array<ArrayBuffer>, n);
      P.clearUpdateRanges(); N.clearUpdateRanges();
      P.addUpdateRange(0, n * 3); N.addUpdateRange(0, n * 3);
      P.needsUpdate = N.needsUpdate = true;
    };
    put(this.body.geometry, s, sp, sn, liveDraw);
    for (const e of this.extra) {
      run(e.s, p, e.p);
      lean(e.s, e.p, e.n);
      put(e.mesh.geometry, e.s, e.p, e.n, e.s.r);
    }
    this.brows?.follow();
  }
  private get on(): Uint8Array {
    return (this._on ??= (() => {
      const a = new Uint8Array(this.kit.body.n);
      for (const i of this.kit.live) a[i] = 1;
      return a;
    })());
  }
  private _on?: Uint8Array;

  /** Where the eyes look, in radians from straight ahead: x to the child's left, y up. */
  lookAt(x: number, y: number) {
    this.gaze.set(x, y);
    this.eyes.forEach((e, i) => {
      // at rest the two eyes point a touch apart, as real ones do
      e.mesh.rotation.set(-y, x + this.apart[i]!, 0, "YXZ");
      e.mesh.updateMatrix();
      (e.u.uTurn!.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e.mesh.rotation));
    });
  }
}
