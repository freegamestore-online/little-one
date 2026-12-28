import * as THREE from "three";
import type { Child } from "./child";

export type Style = "fuzz" | "wisps" | "short" | "bob" | "tied" | "curls";
export interface Cut2 {
  style: Style;
  length: number; // metres
}

/** Strands drawn side by side, each with its own shade. R: shade, G: which strand, A: cover. */
const sheets: (THREE.DataTexture | undefined)[] = [];
/** The fine sheet is for grown hair, which is seen close by: many thin hairs that reach the ends. */
function strands(fine = false): THREE.DataTexture {
  const had = sheets[+fine];
  if (had) return had;
  const W = fine ? 512 : 256, H = 128;
  const data = new Uint8Array(W * H * 4);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const depth = new Float32Array(W * H);
  for (let s = 0; s < (fine ? 210 : 62); s++) {
    const x0 = 10 + rnd() * (W - 20), sway = (rnd() - 0.5) * (fine ? 26 : 40), ph = rnd() * 6, w = fine ? 0.8 + rnd() * 0.75 : 1.1 + rnd() * 1.1, tone = 0.45 + rnd() * 0.55, z = rnd(), end = fine ? 1 - 0.45 * rnd() ** 2 : 0.45 + rnd() * 0.55;
    // not every hair starts at the same place, or roots look cut out with scissors
    const from = fine && s % 3 ? (0.16 * ((s * 37) % 100)) / 100 : 0;
    for (let y = Math.floor(from * H); y < H; y++) {
      const t = y / (H - 1);
      if (t > end) break;
      const x = x0 + sway * t * t + Math.sin(ph + t * 3) * 3 * t;
      const ww = w * (1 - (t / end) ** 3 * 0.75);
      for (let i = Math.floor(x - ww - 1); i <= x + ww + 1; i++) {
        if (i < 0 || i >= W) continue;
        const a = Math.min(1, Math.max(0, ww - Math.abs(i - x) + 0.5));
        const o = y * W + i;
        if (a <= 0) continue;
        if (a * (0.5 + z) > depth[o]!) {
          depth[o] = a * (0.5 + z);
          data[o * 4] = 255 * tone * (1 - 0.35 * Math.abs(i - x) / ww);
          data[o * 4 + 1] = 255 * z;
        }
        data[o * 4 + 3] = Math.max(data[o * 4 + 3]!, 255 * a);
      }
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return (sheets[+fine] = t);
}

const LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace(
    "vec3 irradiance = dotNL * directLight.color;",
    `vec3 irradiance = dotNL * directLight.color;
	vec3 tt = normalize( vAlong );
	vec3 hh = normalize( directLight.direction + geometryViewDir );
	float th1 = dot( tt, hh ) + .06 + ( hairTone - .5 ) * .12, th2 = th1 - .16;
	float s1 = pow( sqrt( max( 0., 1. - th1 * th1 ) ), 90. ), s2 = pow( sqrt( max( 0., 1. - th2 * th2 ) ), 22. );
	float lit = saturate( rawDot( geometryNormal, directLight.direction ) * .65 + .35 );
	vec3 hairLight = directLight.color * lit;`,
  )
  .replace("reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;", "reflectedLight.directSpecular += hairLight * ( vec3( s1 * .045 * uSoft * uSoft ) + s2 * .32 * uSoft * material.diffuseColor ) * uShine;")
  .replace("reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );", "reflectedLight.directDiffuse += hairLight * diffuseBRDF;");

export function hairStuff(color: THREE.Color, down = 0, fine = false, soft = 1) {
  // the down of a newborn is so fine that skin shows through it
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, alphaToCoverage: !down, transparent: !!down, depthWrite: !down, opacity: 1 - down, specularIntensity: 0.25 });
  const u = { uSheet: { value: strands(fine) }, uShine: { value: 1 }, uWetH: { value: 0 }, uSoft: { value: soft } };
  m.userData.u = u;
  m.customProgramCacheKey = () => `hair ${!!down} ${fine}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aAlong; attribute vec4 aStrand; varying vec3 vAlong; varying vec4 vStrand;")
      .replace("#include <uv_vertex>", "vAlong = normalMatrix * aAlong; vStrand = aStrand;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAlong; varying vec4 vStrand; uniform sampler2D uSheet; uniform float uShine, uWetH, uSoft; float hairTone; float rawDot( vec3 a, vec3 b ) { return dot( a, b ); }")
      .replace("#include <lights_physical_pars_fragment>", LIGHT)
      .replace(
        "#include <map_fragment>",
        `
	vec4 st = texture2D( uSheet, vStrand.xy );
	float cov = st.a;
	cov = clamp( ( cov - .32 ) / max( fwidth( cov ), .15 ) + .5, 0., 1. ) ;
	if ( cov < .06 ) discard;
	diffuseColor.a *= cov * min( 1., vStrand.w * 1.6 );
	hairTone = ${fine ? "mix( st.r, vStrand.z, .35 )" : "st.r"};
	diffuseColor.rgb *= ( .55 + .75 * st.r ) * ( .82 + .36 * vStrand.z ) * mix( 1., .55, uWetH );`,
      )
      .replace("#include <aomap_fragment>", `${down ? "" : "reflectedLight.indirectDiffuse *= vStrand.w; reflectedLight.directDiffuse *= .35 + .65 * vStrand.w;"} reflectedLight.indirectSpecular *= vStrand.w * .5; reflectedLight.directSpecular *= vStrand.w;`)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal *= faceDirection; ");
  };
  return m;
}

function shadeOf(fine: boolean) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    s.uniforms.uSheet = { value: strands(fine) };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aStrand; varying vec4 vStrand;").replace("#include <uv_vertex>", "vStrand = aStrand;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vStrand; uniform sampler2D uSheet;").replace("#include <map_fragment>", "if ( texture2D( uSheet, vStrand.xy ).a < .5 ) discard;");
  };
  m.side = THREE.DoubleSide;
  return m;
}

/** Grows hair out of the scalp in the head's own space. */
export function grow(c: Child, cut: Cut2, seed0 = 5): THREE.Mesh {
  const { d, body: s } = c.kit;
  let seed = seed0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const P = c.body.geometry.attributes.position!.array as Float32Array;
  const N = c.body.geometry.attributes.normal!.array as Float32Array;
  const mk = c.body.geometry.attributes.aMk2!.array as Uint8Array;
  const headJ = new THREE.Vector3(...jointOf(c, "head"));
  const e = c.eyes[0]!.c, b = c.size.between;
  const mid = new THREE.Vector3(0, e[1] + 0.35 * b, e[2] - 1.35 * b); // middle of the skull
  // scalp triangles
  const tri: number[] = [];
  const area: number[] = [];
  let sum = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  // the furthest the head reaches in each direction, so that hair lies on it
  const LA = 48, LO = 96;
  const far = new Float32Array(LA * LO);
  const cell = (v: THREE.Vector3) => {
    const r = v.length() || 1;
    const la = Math.min(LA - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, v.y / r))) / Math.PI) * LA));
    const lo = ((Math.floor(((Math.atan2(v.x, v.z) + Math.PI) / (2 * Math.PI)) * LO) % LO) + LO) % LO;
    return la * LO + lo;
  };
  for (let r = 0; r < c.kit.liveDraw; r++) {
    if (mk[r * 4 + 2]! > 60 || P[r * 3 + 1]! < mid.y - b * 1.75) continue; // not the ears or shoulders
    A.set(P[r * 3]!, P[r * 3 + 1]!, P[r * 3 + 2]!).sub(mid);
    const k = cell(A), l = A.length();
    if (l > far[k]!) far[k] = l;
  }
  for (let pass = 0; pass < 12; pass++)
    for (let i = 0; i < far.length; i++)
      if (!far[i]) {
        const la = Math.floor(i / LO), lo = i % LO;
        const v = [far[la * LO + ((lo + 1) % LO)]!, far[la * LO + ((lo + LO - 1) % LO)]!, la ? far[i - LO]! : 0, la < LA - 1 ? far[i + LO]! : 0].filter(Boolean);
        if (v.length) far[i] = v.reduce((x, y) => x + y, 0) / v.length;
      }
  const ix = s.index;
  for (let t = 0; t < ix.length; t += 3) {
    const [i, j, k] = [ix[t]!, ix[t + 1]!, ix[t + 2]!];
    const w = (mk[i * 4 + 3]! + mk[j * 4 + 3]! + mk[k * 4 + 3]!) / 765;
    if (w < (cut.style === "bob" || cut.style === "curls" || (cut.style === "tied" && c.age >= 10) ? 0.1 : 0.25) || P[i * 3 + 1]! < e[1] - b * 0.95) continue;
    A.fromArray(P, i * 3); B.fromArray(P, j * 3).sub(A); C.fromArray(P, k * 3).sub(A);
    sum += (B.cross(C).length() / 2) * w;
    tri.push(t);
    area.push(sum);
  }
  const big = b / 0.031; // against a newborn
  const grown = c.age >= 10;
  const long = cut.length;
  const spec = {
    fuzz: { n: 6500, seg: 3, wide: 0.0046, lift: 0.16, out: 0.0012, curl: 0 },
    wisps: { n: 2400, seg: 6, wide: 0.0055, lift: 0.22, out: 0.003, curl: 0.1 },
    short: { n: grown ? 7000 : 2600, seg: 7, wide: grown ? 0.0027 : 0.0062, lift: 0.2, out: 0.005, curl: 0.05 },
    bob: { n: 2500, seg: 14, wide: 0.0088, lift: 0.2, out: 0.008, curl: 0.04 },
    tied: { n: 2300, seg: 14, wide: 0.0085, lift: 0.1, out: 0.0035, curl: 0.03 },
    curls: { n: grown ? 2300 : 2500, seg: grown ? 28 : 22, wide: 0.0062, lift: 0.6, out: 0.02, curl: 1 },
  }[cut.style];
  const pos: number[] = [], nor: number[] = [], alo: number[] = [], str: number[] = [], idx: number[] = [];
  const n = new THREE.Vector3(), root = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Vector3(), rad = new THREE.Vector3(), side = new THREE.Vector3(), flow = new THREE.Vector3();
  const crown = new THREE.Vector3(0.12, 0.72, -0.68).normalize();
  const sitting = cut.style === "fuzz" || cut.style === "wisps" || cut.style === "short";
  const coiled = cut.style === "curls";
  const tied = cut.style === "tied", bob = cut.style === "bob";
  const tie = new THREE.Vector3(0, mid.y - b * 0.05, mid.z);
  tie.z -= far[cell(A.set(0, -0.05, -1))]! + b * 0.06;
  if (c.age >= 10) tie.set(0, 0.42, -0.9).normalize().multiplyScalar(far[cell(tie)]! + b * 0.06).add(mid); // worn higher
  const tail = tied ? 620 : 0;
  const clear = grown ? 0.45 : 0.62; // how low, against the eyes, a parted fringe opens
  const turns = grown ? 330 : 520;
  /** A random place on the scalp. */
  const pick = () => {
    const x = rnd() * sum;
    let lo = 0, hi = area.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (area[m]! < x) lo = m + 1;
      else hi = m;
    }
    let u = rnd(), v = rnd();
    if (u + v > 1) ((u = 1 - u), (v = 1 - v));
    return [tri[lo]!, u, v] as const;
  };
  // grown hair gathers into locks: each follows the nearest of these
  const locks: { p: THREE.Vector3; j: THREE.Vector3; l: number; s: number }[] = [];
  if (grown && !coiled)
    for (let i = 0; i < (sitting ? 700 : 340); i++) {
      const [t, u, v] = pick(), p = new THREE.Vector3();
      p.addScaledVector(A.fromArray(P, ix[t]! * 3), 1 - u - v).addScaledVector(A.fromArray(P, ix[t + 1]! * 3), u).addScaledVector(A.fromArray(P, ix[t + 2]! * 3), v);
      locks.push({ p, j: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5), l: rnd(), s: rnd() });
    }
  for (let h = 0; h < spec.n + tail; h++) {
    const loose = h >= spec.n; // hair of the tail, from the tie down
    const [t, u, v] = pick();
    const [i, j, k] = [ix[t]!, ix[t + 1]!, ix[t + 2]!];
    const w = 1 - u - v;
    root.set(0, 0, 0).addScaledVector(A.fromArray(P, i * 3), w).addScaledVector(A.fromArray(P, j * 3), u).addScaledVector(A.fromArray(P, k * 3), v);
    n.set(0, 0, 0).addScaledVector(A.fromArray(N, i * 3), w).addScaledVector(A.fromArray(N, j * 3), u).addScaledVector(A.fromArray(N, k * 3), v).normalize();
    let lock: (typeof locks)[0] | undefined;
    if (!loose) for (let q0 = 1e9, z = 0; z < locks.length; z++) { const q1 = locks[z]!.p.distanceToSquared(root); if (q1 < q0) ((q0 = q1), (lock = locks[z])); }
    const cover = (mk[i * 4 + 3]! * w + mk[j * 4 + 3]! * u + mk[k * 4 + 3]! * v) / 255;
    rad.copy(root).sub(mid).normalize();
    // Hair runs away from the crown; long hair falls from a parting instead.
    flow.copy(rad).sub(crown);
    flow.addScaledVector(rad, -flow.dot(rad)).normalize();
    const part = b * 0.35;
    // a few short hairs lie over the parting, and a tied head keeps a fringe
    const front = rad.z > 0.18 && rad.y > 0.3 && c.age < 10;
    const small = !loose && !sitting && !(grown && !coiled) && (tied ? (front && rnd() < 0.6) : cut.style === "bob" ? Math.abs(root.x - part) < b * 0.42 && rad.y > 0.45 && rnd() < 0.6 : rad.y > 0.3 && rnd() < 0.35);
    if (small) {
      if (tied || cut.style === "curls") { flow.x += Math.max(0, rad.z) * 0.8; flow.addScaledVector(rad, -flow.dot(rad)); }
      else flow.set((Math.sign(root.x - part) || 1) * 0.55, -0.1, -0.8).addScaledVector(rad, -rad.y * 0.1);
      flow.normalize();
    } else if (!sitting) {
      const sx = Math.sign(root.x - part + (grown ? (rnd() - 0.5) * 0.03 + 0.03 * Math.sin((root.z / b) * 9) : (rnd() - 0.5) * 0.14) * b) || 1;
      const top = Math.max(0, rad.y);
      flow.set(sx * (0.9 * top + 0.1), -0.55, rad.z > 0.2 ? -0.6 * (1 - top * 0.4) : -0.05);
      if (grown && bob) { flow.z = rad.z > 0.2 ? 0.3 : rad.z > -0.1 ? 0.12 : -0.12 - 0.5 * Math.max(0, -rad.z); if (rad.z > 0.45) flow.y = -0.2; }
      flow.addScaledVector(rad, -flow.dot(rad)).normalize();
    } else {
      // forward over the brow, a little to one side
      const f = Math.max(0, rad.z) * Math.max(0, rad.y);
      flow.x += f * (grown ? 1.7 : 0.9);
      flow.addScaledVector(rad, -flow.dot(rad)).normalize();
    }
    if (tied && !small) flow.copy(tie).sub(root).normalize();
    const L = small ? b * (tied ? 1.0 : 0.75) * (0.7 + 0.5 * rnd()) : tied ? (loose ? b * (c.age >= 10 ? 4.6 : 2.6) * (0.7 + 0.4 * rnd()) : root.distanceTo(tie) * 1.25) : bob ? b * 3.6 : long * (0.72 + 0.4 * rnd()) * (0.45 + 0.55 * cover) * (lock ? 0.72 + 0.62 * lock.l : 1) * (sitting && cut.style !== "fuzz" ? 0.35 + 0.8 * Math.max(0, Math.min(1, rad.y + 0.35)) : 1);
    dir.copy(n).multiplyScalar(spec.lift * (0.6 + 0.8 * rnd()) * (grown && sitting && rad.dot(crown) > 0.9 ? 0.4 : 1)).add(flow).normalize();
    if (lock) dir.addScaledVector(lock.j, (sitting ? 0.6 : 0.2) * Math.min(1, 0.15 + 1.4 * Math.max(0, 0.96 - rad.dot(crown))));
    const loosely = lock ? 0.35 : 1;
    dir.x += (rnd() - 0.5) * 0.35 * loosely; dir.y += (rnd() - 0.5) * 0.25 * loosely; dir.z += (rnd() - 0.5) * 0.35 * loosely;
    dir.normalize();
    const layer = rnd();
    if (loose) {
      root.set((rnd() - 0.5) * b * 0.22, tie.y + (rnd() - 0.5) * b * 0.22, tie.z);
      n.set(0, 0, 0);
      dir.set((rnd() - 0.5) * 0.7, 0.25 + 0.3 * rnd(), -1).normalize();
    }
    const seg = Math.max(3, Math.min(spec.seg, Math.ceil(L / (coiled ? 0.0028 : 0.004)) + 2));
    const step = L / seg;
    const wide = spec.wide * Math.sqrt(big) * (0.7 + 0.6 * rnd()) * (cut.style === "short" ? Math.min(1, 0.5 + long * 14) : 1);
    q.copy(root).addScaledVector(n, -0.0006);
    // hair beside the parting starts at the parting
    if (grown && (bob || tied) && !loose && rad.y > 0.35 && bob) { const g0 = q.x - part; if (Math.abs(g0) < b * 0.34) q.x = part + (g0 * Math.abs(g0)) / (b * 0.34); }
    const base = pos.length / 3;
    const u0 = rnd() * 0.6, u1 = u0 + 0.4, flip = rnd() < 0.5;
    const shade = lock ? lock.s * 0.3 + rnd() * 0.7 : rnd();
    // the ends of a lock come together
    const join = lock ? new THREE.Vector3().subVectors(lock.p, root).multiplyScalar(sitting ? 0.42 : bob ? 0.25 : 0) : undefined;
    const edge = c.age >= 6 && !loose && cover < 0.8 && !(grown && bob && Math.abs(q.x - part) < b * 0.3); // fine hairs along the hairline
    const ph = rnd() * 6.28, coil = spec.curl * (0.004 + 0.004 * rnd()) * Math.sqrt(big);
    const len2 = pos.length;
    for (let g = 0; g <= seg; g++) {
      const f = g / seg;
      rad.copy(q).sub(mid);
      const l = rad.length();
      rad.divideScalar(l);
      side.crossVectors(dir, rad).normalize();
      const ww = wide * (cut.style === "curls" ? 0.8 : 1 - 0.45 * f * f) * 0.5 * (grown && !loose ? Math.min(1, 0.2 + (f * L) / (b * 0.22)) : 1) * (edge ? Math.min(1, 0.12 + (f * L) / (b * 0.32)) : 1);
      const cx = coil ? Math.sin(ph + f * L * turns / Math.sqrt(big)) * coil : 0, cy = coil ? Math.cos(ph + f * L * turns / Math.sqrt(big)) * coil : 0;
      const ao = cut.style === "fuzz" || cut.style === "wisps" ? Math.min(1, cover * cover * 0.9 + 0.08) * (1 - 0.6 * f * f) : Math.min(1, 0.35 + 0.35 * layer + 0.5 * f + (sitting ? 0.2 : 0));
      for (const e2 of [-1, 1]) {
        pos.push(q.x + side.x * (ww * e2 + cx) + rad.x * cy - headJ.x, q.y + side.y * (ww * e2 + cx) + rad.y * cy - headJ.y, q.z + side.z * (ww * e2 + cx) + rad.z * cy - headJ.z);
        // rounded across, so that a flat strip catches light like a lock of hair
        nor.push(rad.x + side.x * e2 * 0.45, rad.y + side.y * e2 * 0.45, rad.z + side.z * e2 * 0.45);
        alo.push(dir.x, dir.y, dir.z);
        str.push((e2 < 0) === flip ? u0 : u1, f, shade, ao);
      }
      if (g === seg) break;
      const cutoff = bob && q.y < mid.y - b * (1.62 + 0.12 * layer);
      idx.push(base + g * 2, base + g * 2 + 1, base + g * 2 + 2, base + g * 2 + 1, base + g * 2 + 3, base + g * 2 + 2);
      // next step
      flow.copy(dir);
      const heavy = loose ? 0.3 : sitting || small ? 0.11 : 0.22;
      flow.y -= heavy * (0.4 + f);
      if (!loose) flow.addScaledVector(rad, -0.12);
      if (tied && !loose && !small) flow.copy(tie).sub(q).normalize().addScaledVector(rad, 0.15);
      flow.normalize();
      q.addScaledVector(flow, tied && !loose && !small ? Math.min(step, q.distanceTo(tie)) : cutoff ? step * 0.02 : step);
      if (join && !cutoff) q.addScaledVector(join, 1 / seg);
      A.copy(q).sub(mid);
      const lift = 0.001 + spec.out * Math.sqrt(big) * (0.25 + 0.75 * layer) * Math.min(1, f * 2.2 + 0.1);
      const min = far[cell(A)]! + lift;
      // the face stays clear
      if (bob && !small && A.z > b * 0.2 && A.y < b * clear) {
        const free = (c.age >= 10 ? 0.8 + 0.42 * layer : 1) * b * ((grown ? 0.4 : 0.62) + (grown ? 0.52 : 0.62) * Math.min(1, (b * clear - A.y) / (b * 0.5)));
        if (Math.abs(A.x) < free) { q.x = Math.sign(A.x || 1) * (Math.abs(A.x) * 0.4 + free * 0.6); A.x = q.x - mid.x; }
      }
      // the ends hang in, they do not fly
      if (grown && bob && A.y < -b * 0.5) { const w0 = Math.hypot(A.x, A.z), w1 = b * (1.72 + 0.14 * layer) - 0.34 * Math.max(0, Math.min(b * 1.1, -A.y - b * 0.5)); if (w0 > w1) { q.x = mid.x + (A.x * w1) / w0; q.z = mid.z + (A.z * w1) / w0; A.copy(q).sub(mid); } }
      if (grown && bob && A.y >= -b * 0.5) { const w2 = far[cell(A)]! + b * 0.4, w3 = A.length(); if (w3 > w2) { q.copy(mid).addScaledVector(A, w2 / w3); A.copy(q).sub(mid); } }
      if (loose) { const back = mid.z - b * 0.75 - layer * b * 0.25; if (q.y < mid.y - b && q.z > back) q.z = back; dir.copy(flow); continue; }
      const low = !sitting && !bob && !tied && q.y < mid.y - b * 1.9; // free below the jaw
      const ll = A.length();
      if (ll < min && !low) q.copy(mid).addScaledVector(A, min / ll);
      else if (low) {
        // over the neck and shoulders
        const reach = b * (0.95 + Math.max(0, mid.y - b * 2.4 - q.y) / b * 0.9);
        const hx = q.x, hz = q.z - (mid.z + b * 0.15);
        const hr = Math.hypot(hx, hz);
        if (hr < reach) { q.x = (hx / hr) * reach; q.z = mid.z + b * 0.15 + (hz / hr) * reach; }
      }
      // dir from the actual step
      dir.set(q.x + headJ.x - (pos[len2 + g * 6]! + headJ.x + pos[len2 + g * 6 + 3]! + headJ.x) / 2, 0, 0);
      dir.copy(flow);
    }
  }
  // the fine short hairs that every hairline has
  if (grown && !coiled)
    for (let h = 0, tries = 0; h < (sitting ? 500 : tied ? 2600 : 1500) && tries < 60000; tries++) {
      const [t, u, v] = pick(), w = 1 - u - v, [i, j, k] = [ix[t]!, ix[t + 1]!, ix[t + 2]!];
      const cover = (mk[i * 4 + 3]! * w + mk[j * 4 + 3]! * u + mk[k * 4 + 3]! * v) / 255;
      if (cover < 0.05 || cover > 0.62) continue;
      h++;
      q.set(0, 0, 0).addScaledVector(A.fromArray(P, i * 3), w).addScaledVector(A.fromArray(P, j * 3), u).addScaledVector(A.fromArray(P, k * 3), v);
      rad.copy(q).sub(mid).normalize();
      const sx = Math.sign(q.x - b * 0.35) || 1, top = Math.max(0, rad.y);
      if (tied) flow.copy(tie).sub(q).normalize();
      else if (sitting) flow.copy(rad).sub(crown);
      else flow.set(sx * (0.9 * top + 0.1), -0.45, -0.5);
      flow.x += (rnd() - 0.5) * 0.5; flow.y += (rnd() - 0.5) * 0.35; flow.z += (rnd() - 0.5) * 0.3;
      const L = b * (tied ? 0.55 : 0.4) * (0.4 + 0.8 * rnd()) * (0.5 + cover), seg = 4, base = pos.length / 3, u0 = rnd() * 0.85, shade = 0.15 + 0.5 * rnd(), wide = (tied ? 0.00075 : 0.0011) * Math.sqrt(big) * (0.6 + 0.8 * rnd()), up = (tied ? 0.0002 : 0.0006) + (tied ? 0.0006 : 0.0012) * rnd();
      for (let g = 0; g <= seg; g++) {
        const f = g / seg;
        rad.copy(q).sub(mid).normalize();
        dir.copy(flow).addScaledVector(rad, -flow.dot(rad)).normalize();
        side.crossVectors(dir, rad).normalize();
        const ww = wide * (0.35 + 0.65 * Math.sin(Math.PI * (0.12 + 0.76 * f)));
        for (const e2 of [-1, 1]) {
          pos.push(q.x + side.x * ww * e2 - headJ.x, q.y + side.y * ww * e2 - headJ.y, q.z + side.z * ww * e2 - headJ.z);
          nor.push(rad.x + side.x * e2 * 0.45, rad.y + side.y * e2 * 0.45, rad.z + side.z * e2 * 0.45);
          alo.push(dir.x, dir.y, dir.z);
          str.push(e2 < 0 ? u0 : u0 + 0.08, 0.2 + f * 0.45, shade, tied ? 0.5 : 0.65);
        }
        if (g === seg) break;
        idx.push(base + g * 2, base + g * 2 + 1, base + g * 2 + 2, base + g * 2 + 1, base + g * 2 + 3, base + g * 2 + 2);
        q.addScaledVector(dir, L / seg);
        A.copy(q).sub(mid);
        const min = far[cell(A)]! + up * (0.4 + f * 2), ll = A.length();
        if (ll < min) q.copy(mid).addScaledVector(A, min / ll);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aAlong", new THREE.Float32BufferAttribute(alo, 3));
  g.setAttribute("aStrand", new THREE.Float32BufferAttribute(str, 4));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, hairStuff(new THREE.Color(c.look.hair), cut.style === "fuzz" ? 0.72 : cut.style === "wisps" ? 0.3 : 0, grown, grown && cut.style === "short" ? 0.45 : 1));
  mesh.castShadow = cut.style !== "fuzz";
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = shadeOf(grown);
  void d;
  return mesh;
}

const jointOf = (c: Child, name: string): [number, number, number] => {
  const { d } = c.kit;
  const i = (d.k + d.bones.indexOf(name)) * 3;
  return [c.rest[i]!, c.rest[i + 1]!, c.rest[i + 2]!];
};

/** Eyebrows: short hairs that ride on the skin and move with the face. */
export class Brows {
  mesh: THREE.SkinnedMesh;
  private at: Uint32Array; // three drawn points a hair
  private w: Float32Array;
  private hairs: { side: number; f: number; len: number; dir: THREE.Vector3; wide: number }[] = [];
  constructor(private c: Child) {
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const age = c.age, b = c.size.between;
    const old = Math.max(0, Math.min(1, (age - 8) / 5)); // brows settle lower and flatter, with finer and more hairs
    const count = Math.round(90 + 310 * Math.min(1, age / 7) + 420 * old);
    const P = c.body.geometry.attributes.position!.array as Float32Array;
    const ix = c.kit.body.index;
    const at: number[] = [], w: number[] = [];
    // triangles of the front of the face, near the brows
    const near: number[] = [];
    const e = c.eyes[0]!.c;
    for (let t = 0; t < c.kit.liveTris; t += 3) {
      const r = ix[t]! * 3;
      const x = Math.abs(P[r]!), y = P[r + 1]! - e[1];
      if (x < b * 1.05 && y > b * 0.08 && y < b * 0.75 && P[r + 2]! > e[2] - b * 0.35) near.push(t);
    }
    const thick = 0.045 + 0.03 * Math.min(1, age / 12) + 0.02 * c.look.genes.male * Math.max(0, (age - 9) / 8) - 0.024 * old;
    const arch = 0.075 - 0.028 * old * (0.4 + 0.6 * c.look.genes.male), rise = 0.36 - (0.045 + 0.03 * c.look.genes.male) * old;
    for (const side of [1, -1])
      for (let h = 0; h < count; h++) {
        let f = rnd() ** 0.9;
        if (age >= 9 && f < 0.16 && rnd() > f / 0.16) f = 0.16 + 0.6 * rnd(); // it thins out towards the nose
        const x = side * b * (0.2 + 0.62 * f);
        const y = e[1] + b * (rise + arch * Math.sin(Math.min(1, f * 1.25) * Math.PI * 0.62) * 1.4 - 0.14 * Math.max(0, f - 0.6)) + (rnd() - 0.5) * 2 * b * thick * (1 - 0.65 * f - 0.25 * old * f * f) * (1 - 0.35 * old * Math.max(0, 1 - f * 5));
        // straight back onto the skin
        for (const t of near) {
          const i = ix[t]! * 3, j = ix[t + 1]! * 3, k = ix[t + 2]! * 3;
          const x1 = P[i]!, y1 = P[i + 1]!, x2 = P[j]!, y2 = P[j + 1]!, x3 = P[k]!, y3 = P[k + 1]!;
          const den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
          if (den <= 0) continue;
          const u = ((y2 - y3) * (x - x3) + (x3 - x2) * (y - y3)) / den, v = ((y3 - y1) * (x - x3) + (x1 - x3) * (y - y3)) / den;
          if (u < 0 || v < 0 || u + v > 1) continue;
          at.push(ix[t]!, ix[t + 1]!, ix[t + 2]!);
          w.push(u, v, 1 - u - v);
          const up = 1.1 - 1.5 * f;
          this.hairs.push({ side, f, len: b * (0.075 + 0.05 * rnd()) * (1 - 0.12 * old) * (1 - 0.3 * f), dir: new THREE.Vector3(side, up + (rnd() - 0.5) * 0.5, 0.1).normalize(), wide: b * (0.0032 + 0.0018 * rnd()) * (1 - 0.42 * old) * (0.6 + 0.5 * Math.min(1, age / 8)) });
          break;
        }
      }
    this.at = Uint32Array.from(at);
    this.w = Float32Array.from(w);
    const n = this.hairs.length;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage));
    const si = new Uint16Array(n * 12), sw = new Float32Array(n * 12);
    for (let i = 0; i < n * 3; i++) ((si[i * 4] = 6), (sw[i * 4] = 1));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
    const col = new THREE.Color(c.look.hair).multiplyScalar(age >= 10 ? 0.62 : 1.1 + 0.35 * old).lerp((c.skinU.uTone!.value as THREE.Color).clone().multiplyScalar(0.8), age >= 10 ? 0.16 : Math.max(0.22 + 0.26 * Math.min(1, Math.max(0, (age - 8) / 5)), 0.9 - age * 0.16));
    this.mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
    this.mesh.bind(c.skeleton, new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    c.root.add(this.mesh);
    this.follow();
  }
  follow() {
    const g = this.c.body.geometry;
    const P = g.attributes.position!.array as Float32Array, N = g.attributes.normal!.array as Float32Array;
    const op = this.mesh.geometry.attributes.position as THREE.BufferAttribute, on = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    const p = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), s = new THREE.Vector3(), d = new THREE.Vector3();
    this.hairs.forEach((h, i) => {
      p.set(0, 0, 0);
      n.set(0, 0, 0);
      for (let k = 0; k < 3; k++) {
        const r = this.at[i * 3 + k]! * 3, w = this.w[i * 3 + k]!;
        p.addScaledVector(a.fromArray(P, r), w);
        n.addScaledVector(a.fromArray(N, r), w);
      }
      n.normalize();
      d.copy(h.dir).addScaledVector(n, -h.dir.dot(n)).normalize();
      s.crossVectors(d, n).normalize();
      if (this.c.age >= 10) s.negate(); // facing out, so that they are lit from the front like the skin under them
      p.addScaledVector(n, 0.00012);
      op.setXYZ(i * 3, p.x + s.x * h.wide, p.y + s.y * h.wide, p.z + s.z * h.wide);
      op.setXYZ(i * 3 + 1, p.x - s.x * h.wide, p.y - s.y * h.wide, p.z - s.z * h.wide);
      p.addScaledVector(d, h.len).addScaledVector(n, h.len * 0.05);
      op.setXYZ(i * 3 + 2, p.x, p.y, p.z);
      for (let k = 0; k < 3; k++) on.setXYZ(i * 3 + k, n.x, n.y, n.z);
    });
    op.needsUpdate = on.needsUpdate = true;
  }
}
