import * as THREE from "three";
import { mat, shade } from "./mats";
import { ball, box, flat, group, lathe, put, ring, rod, soft, tube, turned, type P3 } from "./build";
import { highchair } from "./highchair";
import type { Seat } from "./seat";
import * as things from "./things";

/** Somewhere the child can be, and how to look at them there. */
export interface Spot {
  at: P3; // the surface
  turn: number;
  yaw: number; // the way the camera stands, from in front of the child
  pitch: number;
  near?: number; // closer than 1, or further away
  lift?: number; // look this much higher, in child heights
  seat?: Seat;
}
export type Place = "bedroom" | "kitchen" | "bathroom" | "garden" | "clinic";
export type SpotName = "cot" | "table" | "rug" | "nest" | "stand" | "bed" | "desk" | "chairside" | "high" | "meal" | "tub" | "basin" | "lawn" | "swing" | "couch" | "lap" | "exam";

export interface Room { group: THREE.Group; spots: Partial<Record<SpotName, Spot>>; named: Record<string, THREE.Object3D> }

const PICTURES = `
	vec2 k = p.xy; float d1 = length( k - vec2( .02, .03 ) ), sky = smoothstep( - .1, .12, p.y );`;
void PICTURES;

/** The view outside, soft with distance; brightness follows the hour. */
export function outside(w: number, h: number, far = false) {
  const u = { uDay: { value: 1 }, uWarm: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }",
    fragmentShader: `varying vec2 v; uniform float uDay, uWarm;
	float h1( float n ) { return fract( sin( n ) * 43758.5 ); }
	void main() {
		vec3 sky = mix( vec3( .82, .9, .97 ), vec3( .42, .64, .92 ), v.y );
		sky = mix( sky, mix( vec3( 1., .62, .36 ), vec3( .5, .46, .7 ), v.y ), uWarm );
		float t = 0.;
		${far ? "for ( int i = 0; i < 26; i ++ ) { float f = float( i ); vec2 c = vec2( ( f + h1( f * 3.1 ) ) / 26., .02 + .13 * h1( f * 7.7 ) ); t = max( t, smoothstep( .13, .06, length( ( v - c ) * vec2( 2.2, 1. ) ) ) ); }" : "for ( int i = 0; i < 9; i ++ ) { float f = float( i ); vec2 c = vec2( h1( f * 3.1 ), .08 + .34 * h1( f * 7.7 ) ); t = max( t, smoothstep( .3, .08, length( ( v - c ) * vec2( 1.2, 1. ) ) ) ); }"}
		vec3 leaf = mix( vec3( .2, .36, .16 ), vec3( .5, .62, .3 ), v.y * 1.6 + .1 );
		vec3 c = mix( sky * 1.5, leaf, t * .85 );
		c = mix( vec3( .012, .018, .045 ) * ( 1. + v.y ), c, uDay );
		gl_FragColor = vec4( c * mix( 1., 1.25, uDay ), 1. );
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  o.userData.u = u;
  return o;
}

const W = { wall: "#d9ddd2", wall2: "#cfd9dc", trim: "#f1eee8", floor: "#c39a6b", oak: "#c79f70", white: "#f0eeea", sage: "#9aae98", sand: "#dccfb8", clay: "#c98f72", navy: "#41566c" };

/** Floor, back wall, side walls and a window on the left. */
function shell(o: { wall: string; floor: THREE.Material; wide?: number; deep?: number; window?: "left" | "back"; tiles?: string }) {
  const g = new THREE.Group();
  const w = o.wide ?? 4.4, d = 1.9, front = o.deep ?? 3, h = 2.6;
  const wall = mat("plaster", o.wall), trim = mat("paint", W.trim);
  const lower = o.tiles ? mat("tile", o.tiles, { scale: 0.15 }) : wall;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d + front).rotateX(-Math.PI / 2), o.floor);
  f.position.z = (front - d) / 2;
  f.receiveShadow = true;
  g.add(f);
  const solid = (ww: number, hh: number, p: P3, r: P3, m: THREE.Material) => g.add(flat(ww, hh, m, p, r));
  const win = { w: 1.25, h: 1.35, y: 1.6 };
  // left wall with a hole for the window, or whole
  const side = (x: number, r: number, holed: boolean) => {
    if (!holed) return solid(d + front, h, [x, h / 2, (front - d) / 2], [0, r, 0], lower);
    const cz = -0.55, L = -d, R = front;
    const lo = win.y - win.h / 2, hi = win.y + win.h / 2;
    solid(R - L, lo, [x, lo / 2, (L + R) / 2], [0, r, 0], lower);
    solid(R - L, h - hi, [x, (h + hi) / 2, (L + R) / 2], [0, r, 0], wall);
    solid(cz - win.w / 2 - L, win.h, [x, win.y, (L + cz - win.w / 2) / 2], [0, r, 0], wall);
    solid(R - cz - win.w / 2, win.h, [x, win.y, (R + cz + win.w / 2) / 2], [0, r, 0], wall);
    const s = Math.sign(x);
    const v = outside(3.2, 2.6);
    put(v, [x + s * 0.5, win.y, cz], [0, r, 0]);
    g.add(v);
    g.userData.view = v.userData.u;
    for (const z of [-1, 0, 1]) g.add(box(0.05, win.h, 0.05, trim, [x + s * 0.03, win.y, cz + (z * win.w) / 2]));
    for (const y of [lo, win.y + 0.12, hi]) g.add(box(0.05, 0.05, win.w, trim, [x + s * 0.03, y, cz]));
    g.add(box(0.2, 0.035, win.w + 0.14, trim, [x - s * 0.06, lo - 0.02, cz]));
    // curtains
    const linen = mat("cloth", "#ece4d6", { side: THREE.DoubleSide });
    for (const k of [-1, 1]) {
      const c = new THREE.PlaneGeometry(0.62, 2.1, 60, 6);
      const a = c.attributes.position!;
      for (let i = 0; i < a.count; i++) a.setZ(i, 0.035 * Math.sin(a.getX(i) * 62) + 0.012 * Math.sin(a.getX(i) * 23 + a.getY(i) * 2));
      c.computeVertexNormals();
      const m = put(new THREE.Mesh(c, linen), [x - s * 0.09, 1.38, cz + k * (win.w / 2 + 0.2)], [0, r, 0]);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    g.add(rod(0.012, 2.2, mat("wood", "#8a6a48"), [x - s * 0.09, 2.44, cz], [Math.PI / 2, 0, 0]));
  };
  side(-w / 2, Math.PI / 2, o.window !== "back");
  side(w / 2, -Math.PI / 2, false);
  if (o.tiles) {
    solid(w, 1.5, [0, 0.75, -d], [0, 0, 0], lower);
    solid(w, h - 1.5, [0, (h + 1.5) / 2, -d], [0, 0, 0], wall);
  } else solid(w, h, [0, h / 2, -d], [0, 0, 0], wall);
  g.add(box(w, 0.11, 0.02, trim, [0, 0.055, -d + 0.01]), box(0.02, 0.11, d + front, trim, [-w / 2 + 0.01, 0.055, (front - d) / 2]), box(0.02, 0.11, d + front, trim, [w / 2 - 0.01, 0.055, (front - d) / 2]));
  // corners hold less light
  g.add(put(shade(w, 0.1, 0.35, 0.16), [0, 0.002, -d + 0.06]));
  // sun on the back wall, through the window
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSun: { value: 1 } },
      vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }",
      fragmentShader: `varying vec2 v; uniform float uSun; void main() { vec2 q = v; q.x -= ( q.y - .5 ) * .35 - .02; vec2 e = smoothstep( vec2( .1 ), vec2( .17 ), q ) * smoothstep( vec2( .9 ), vec2( .83 ), q );
	float bar = smoothstep( .012, .04, abs( q.x - .5 ) ) * smoothstep( .012, .04, abs( q.y - .55 ) ); float leaf = .8 + .2 * sin( q.x * 21. + q.y * 13. ) * sin( q.y * 17. - q.x * 9. ); gl_FragColor = vec4( vec3( 1., .9, .74 ) * .16 * e.x * e.y * bar * leaf * uSun, 1. ); }`,
    }),
  );
  put(patch, [0.55, 1.45, -d + 0.012]);
  g.add(patch);
  g.userData.patch = (patch.material as THREE.ShaderMaterial).uniforms;
  return g;
}

function frame(w: number, h: number, p: P3, art: string, r: P3 = [0, 0, 0]) {
  const m = mat("matt", "#f6f1e6", { pattern: `vec2 k = p.xy / vec2( ${(w / 2).toFixed(3)}, ${(h / 2).toFixed(3)} );\n${art}` });
  return put(group(box(w + 0.05, h + 0.05, 0.02, mat("wood", W.oak), [0, 0, 0], 0.004), box(w, h, 0.004, m, [0, 0, 0.0105], 0.001)), p, r);
}
const ART = {
  hills: "col = mix( vec3( .93, .86, .74 ), vec3( .62, .74, .7 ), step( k.y, .1 + .18 * sin( k.x * 3. ) ) ); col = mix( col, vec3( .38, .53, .47 ), step( k.y, - .25 + .15 * sin( k.x * 4. + 2. ) ) ); col = mix( col, vec3( .9, .6, .35 ), smoothstep( .23, .21, length( k - vec2( .35, .5 ) ) ) );",
  bear: "col = vec3( .93, .9, .83 ); vec2 q = vec2( abs( k.x ), k.y ); float b = min( length( q * vec2( 1., 1.1 ) - vec2( 0., - .05 ) ) - .5, length( q - vec2( .4, .42 ) ) - .19 ); col = mix( col, vec3( .62, .43, .3 ), smoothstep( .02, 0., b ) ); col = mix( col, vec3( .86, .72, .58 ), smoothstep( .21, .19, length( q * vec2( 1., 1.3 ) - vec2( 0., - .3 ) ) ) ); col = mix( col, vec3( .1 ), smoothstep( .06, .045, length( q - vec2( .19, .08 ) ) ) + smoothstep( .085, .07, length( q * vec2( 1., 1.4 ) - vec2( 0., - .2 ) ) ) );",
  stars: "col = vec3( .16, .24, .38 ); for ( int i = 0; i < 9; i ++ ) { float f = float( i ); vec2 c = vec2( fract( sin( f * 5.3 ) * 41. ), fract( sin( f * 9.1 ) * 77. ) ) * 1.7 - .85; vec2 z = k - c; float a = atan( z.y, z.x ); col = mix( col, vec3( .96, .86, .55 ), smoothstep( .02, 0., length( z ) - .07 - .035 * cos( a * 5. ) ) ); }",
  band: "col = vec3( .12, .11, .14 ); float r = length( k - vec2( 0., .1 ) ); col = mix( col, vec3( .9, .32, .24 ), step( r, .55 ) * step( .5, fract( r * 9. ) ) ); col = mix( col, vec3( .95, .9, .8 ), step( abs( k.y + .72 ), .07 ) * step( abs( k.x ), .6 ) );",
  wave: "col = mix( vec3( .95, .75, .55 ), vec3( .3, .5, .62 ), smoothstep( - .02, .02, sin( k.x * 5. + k.y * 9. ) + k.y ) );",
  chart: "col = vec3( .97 ); vec2 g = floor( ( k + 1. ) * vec2( 4., 5. ) ); vec2 q = fract( ( k + 1. ) * vec2( 4., 5. ) ) - .5; float s = .14 + .05 * g.y; float e = step( abs( q.x ), s ) * step( abs( q.y ), s ) * ( 1. - step( .3 * s, abs( abs( q.y ) - s * .5 ) ) * step( - s * .5, q.x ) ); col = mix( col, vec3( .1 ), e * step( .5, g.x ) * step( g.x, 6.5 ) );",
};

export type Stage = "baby" | "child" | "teen";

export function bedroom(stage: Stage, accent: string): Room {
  const g = new THREE.Group();
  const named: Room["named"] = {};
  const spots: Room["spots"] = {};
  const oak = mat("wood", W.oak), white = mat("paint", W.white), sheet = mat("cloth", "#f3f0ea");
  const s = shell({ wall: stage === "teen" ? "#c9cfd3" : stage === "child" ? "#d3dcd9" : W.wall, floor: mat("boards", W.floor) });
  g.add(s);
  Object.assign(g.userData, s.userData);
  // rug
  const rugR = 1.02;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(rugR, rugR + 0.01, 0.018, 64), mat("rug", stage === "teen" ? "#8b8f98" : "#ddd3c0", { pattern: `float rr = length( p.xz ); col = mix( col, uB, ${stage === "teen" ? "0." : "smoothstep( .72, .73, rr ) * smoothstep( .86, .85, rr )"} );`, color2: accent }));
  put(rug, [0.15, 0.009, 0.35]);
  rug.receiveShadow = true;
  g.add(rug);
  spots.rug = { at: [0.15, 0.019, 0.4], turn: 0, yaw: 0.25, pitch: 0.42 };
  spots.stand = { at: [0.1, 0.019, 0.2], turn: 0, yaw: 0.12, pitch: 0.12, lift: 0.02 };

  // armchair, for cuddles and feeds
  const chair = new THREE.Group();
  const ch = mat("cloth", stage === "teen" ? W.navy : W.sage, { felt: true });
  chair.add(soft(0.72, 0.2, 0.68, ch, [0, 0.34, 0.02], 0.12), soft(0.78, 0.72, 0.2, ch, [0, 0.66, -0.34], 0.1, [-0.16, 0, 0]), soft(0.16, 0.36, 0.7, ch, [-0.42, 0.44, 0], 0.1), soft(0.16, 0.36, 0.7, ch, [0.42, 0.44, 0], 0.1), box(0.86, 0.14, 0.7, ch, [0, 0.21, 0], 0.03));
  for (const [x, z] of [[-0.36, 0.28], [0.36, 0.28], [-0.36, -0.28], [0.36, -0.28]] as const) chair.add(rod(0.014, 0.15, oak, [x, 0.075, z], [0, 0, 0], 0.022));
  put(chair, [1.55, 0, -0.55], [0, -0.45, 0]);
  g.add(chair, put(shade(0.8, 0.7, 0.5), [1.55, 0.004, -0.55], [0, -0.45, 0]));
  if (stage === "baby") {
    // where the feeding cushion goes, which is shaped round the baby
    named.nest = new THREE.Group();
    g.add(named.nest);
    named.knit = new THREE.Mesh(undefined, mat("knit", "#efe6d8", { felt: true }));
    ((named.knit as THREE.Mesh).material as THREE.Material).vertexColors = true;
    named.piping = new THREE.Mesh(undefined, mat("cloth", accent));
    // from about one they sit in the chair itself
    spots.lap = { at: [1.55, 0.448, -0.55], turn: -0.45, yaw: 0.3, pitch: 0.42, near: 1, seat: { front: 0.36, back: { z: -0.2, tilt: 0.2, lean: true }, floor: 0.448, deep: true } };
    spots.nest = { at: [1.555, 0.545, -0.52], turn: -0.45, yaw: 0.02, pitch: 0.78, near: 0.92 };
  } else spots.nest = { at: [1.5, 0.46, -0.46], turn: -0.45, yaw: 0.3, pitch: 0.18 };

  // pictures and lamp
  g.add(frame(0.36, 0.46, [0.15, 1.72, -1.88], stage === "teen" ? ART.band : ART.bear), frame(0.3, 0.38, [0.66, 1.62, -1.88], stage === "teen" ? ART.wave : ART.hills));
  if (stage !== "teen") g.add(frame(0.26, 0.26, [0.64, 2.05, -1.88], ART.stars));
  const lamp = group(rod(0.13, 0.02, oak, [0, 0.01, 0]), rod(0.012, 1.3, oak, [0, 0.66, 0]), lathe([[0.17, 0], [0.11, 0.24]], new THREE.MeshPhysicalMaterial({ color: "#fbf1de", emissive: "#ffb866", emissiveIntensity: 0, roughness: 0.9, side: THREE.DoubleSide }), [0, 1.24, 0]));
  put(lamp, [2, 0, -1.35]);
  g.add(lamp, put(shade(0.2, 0.2, 0.4), [2, 0.004, -1.35]));
  named.shade = lamp.children[2]!;
  named.lamp = lamp;

  if (stage === "baby") {
    // cot: clear, with a firm flat mattress and one fitted sheet
    const cot = new THREE.Group();
    const L = 1.26, B = 0.68, top = 0.96, bed = 0.5;
    cot.add(box(B, 0.1, L, sheet, [0, bed - 0.05, 0], 0.03), box(B + 0.02, 0.03, L + 0.02, white, [0, bed - 0.13, 0]));
    const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.6, 12), white, 34);
    bars.receiveShadow = true;
    const M = new THREE.Matrix4();
    let n = 0;
    for (const x of [-1, 1]) for (let i = 0; i < 13; i++) bars.setMatrixAt(n++, M.makeTranslation(x * (B / 2 + 0.02), 0.65, -L / 2 + 0.05 + (i * (L - 0.1)) / 12));
    for (const z of [-1]) for (let i = 0; i < 8; i++) bars.setMatrixAt(n++, M.makeTranslation(-B / 2 + 0.05 + (i * (B - 0.1)) / 7, 0.65, z * (L / 2 + 0.02)));
    bars.count = n;
    cot.add(bars);
    for (const x of [-1, 1]) cot.add(box(0.035, 0.05, L + 0.06, white, [x * (B / 2 + 0.02), top, 0], 0.015), box(0.03, 0.05, L + 0.04, white, [x * (B / 2 + 0.02), 0.35, 0], 0.008));
    cot.add(box(B + 0.06, 0.05, 0.035, white, [0, top, -L / 2 - 0.02], 0.015), box(B + 0.06, 0.05, 0.03, white, [0, 0.35, -L / 2 - 0.02]), box(B + 0.06, 0.34, 0.03, white, [0, 0.42, L / 2 + 0.02], 0.015));
    for (const x of [-1, 1]) for (const z of [-1, 1]) cot.add(box(0.045, z > 0 ? 0.62 : 0.99, 0.045, oak, [x * (B / 2 + 0.02), z > 0 ? 0.31 : 0.495, z * (L / 2 + 0.02)], 0.012));
    put(cot, [-1.28, 0, -0.85]);
    g.add(cot, put(shade(B, L, 0.55), [-1.28, 0.004, -0.85]));
    named.cot = cot;
    spots.cot = { at: [-1.28, 0.505, -0.6], turn: 0, yaw: 0.16, pitch: 0.98, near: 0.98 };
    // mobile, hung well out of reach
    const mob = new THREE.Group();
    mob.add(ring(0.16, 0.006, oak, [0, 0, 0], [Math.PI / 2, 0, 0]));
    ["#e7b96a", accent, "#e8e2d6", "#c98f72", "#9aae98"].forEach((c, i) => {
      const a = (i / 5) * Math.PI * 2;
      const x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16;
      mob.add(rod(0.0008, 0.16, white, [x, -0.08, z], [0, 0, 0], 0.0008, 5), i % 2 ? ball(0.03, mat("fur", c), [x, -0.18, z], [1.3, 0.75, 0.9]) : ball(0.026, mat("fur", c), [x, -0.18, z]));
    });
    mob.add(rod(0.001, 0.9, white, [0, 0.45, 0], [0, 0, 0], 0.001, 5));
    put(mob, [-1.28, 1.72, -1.15]);
    g.add(mob);
    named.mobile = mob;
    // changing table
    const tab = new THREE.Group();
    tab.add(box(0.58, 0.03, 0.86, oak, [0, 0.86, 0]), box(0.56, 0.02, 0.8, oak, [0, 0.45, 0]), box(0.56, 0.02, 0.8, oak, [0, 0.12, 0]));
    for (const x of [-1, 1]) for (const z of [-1, 1]) tab.add(box(0.04, 0.88, 0.04, white, [x * 0.265, 0.44, z * 0.4]));
    for (const x of [-1, 1]) tab.add(box(0.02, 0.08, 0.86, white, [x * 0.28, 0.91, 0]));
    tab.add(box(0.58, 0.08, 0.02, white, [0, 0.91, -0.42]));
    const pad = new THREE.Group();
    const vinyl = mat("cloth", "#e6ecec");
    pad.add(box(0.5, 0.045, 0.74, vinyl, [0, 0.895, 0.02], 0.02));
    for (const x of [-1, 1]) pad.add(put(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.66, 8, 20), vinyl), [x * 0.225, 0.925, 0.02], [Math.PI / 2, 0, 0]));
    pad.children.forEach((c) => (c.castShadow = c.receiveShadow = true));
    tab.add(pad);
    for (let i = 0; i < 4; i++) tab.add(box(0.2, 0.022, 0.15, mat("cloth", i % 2 ? "#fbfaf7" : "#eef2f3"), [-0.12, 0.475 + i * 0.024, 0.2], 0.01));
    tab.add(put(things.basket(), [0.1, 0.13, 0.12]));
    put(tab, [0.55, 0, -1.38]);
    g.add(tab, put(shade(0.56, 0.8, 0.5), [0.55, 0.004, -1.38]));
    named.table = tab;
    spots.table = { at: [0.55, 0.918, -1.42], turn: 0, yaw: 0.05, pitch: 0.95, near: 1.02 };
  } else {
    // a proper bed
    const bed = new THREE.Group();
    const L = 1.92, B = 0.92;
    bed.add(box(B + 0.06, 0.2, L + 0.06, oak, [0, 0.24, 0], 0.02), soft(B, 0.2, L, sheet, [0, 0.42, 0], 0.03), box(B + 0.08, stage === "teen" ? 0.8 : 0.72, 0.05, oak, [0, 0.45, -L / 2 - 0.03], 0.03), soft(0.6, 0.12, 0.38, sheet, [0, 0.55, -L / 2 + 0.24], 0.35));
    for (const x of [-1, 1]) for (const z of [-1, 1]) bed.add(box(0.05, 0.16, 0.05, oak, [x * 0.4, 0.08, z * 0.88]));
    const quilt = soft(B + 0.1, 0.13, 1.2, mat("cloth", accent, { pattern: stage === "child" ? "vec2 qq = fract( p.xz * 5. ) - .5; col = mix( col, uB, smoothstep( .17, .15, length( qq ) ) );" : "col = mix( col, uB, step( .5, fract( p.x * 7. ) ) * .8 );", color2: stage === "child" ? "#f4ead2" : "#cfd4da" }), [0, 0.53, 0.34], 0.12);
    bed.add(quilt);
    named.quilt = quilt;
    put(bed, [-1.55, 0, -0.85]);
    g.add(bed, put(shade(B, L, 0.55), [-1.55, 0.004, -0.85]));
    spots.bed = { at: [-1.55, 0.535, -0.72], turn: 0, yaw: 0.35, pitch: 0.72, near: 1.0 };
    // desk under the pictures
    const desk = new THREE.Group();
    const top = stage === "teen" ? 0.72 : 0.6;
    desk.add(box(1.05, 0.03, 0.52, oak, [0, top, 0], 0.01), box(0.32, top - 0.05, 0.48, white, [0.34, (top - 0.02) / 2, 0]));
    for (const z of [-1, 1]) desk.add(box(0.035, top, 0.035, oak, [-0.48, top / 2, z * 0.22]));
    for (const y of [0.2, 0.42]) desk.add(ball(0.014, oak, [0.34, y, 0.25]));
    if (stage === "teen") desk.add(put(things.laptop(), [-0.05, top + 0.017, -0.02], [0, 0, 0]));
    else desk.add(put(things.pencils(), [-0.36, top + 0.015, -0.14]), box(0.21, 0.002, 0.29, mat("matt", "#fdfcf8", { pattern: "vec2 k = p.xz * 9.; col = mix( col, vec3( .9, .45, .3 ), smoothstep( .32, .3, length( k - vec2( .1, .4 ) ) ) ); col = mix( col, vec3( .35, .6, .4 ), step( .75 + .15 * sin( k.x * 6. ), k.y ) );" }), [-0.06, top + 0.017, 0.06], 0.001));
    put(desk, [0.62, 0, -1.6]);
    g.add(desk, put(shade(1.05, 0.5, 0.45), [0.62, 0.004, -1.6]));
    const tall = stage === "teen" ? 0.45 : 0.36;
    const st = things.stool(tall, mat("cloth", accent, { felt: true }), oak);
    named.stool = st;
    st.userData.top = tall + 0.032;
    put(st, [0.55, 0, -1.05]);
    g.add(st, put(shade(0.34, 0.34, 0.45), [0.55, 0.004, -1.05]));
    // the child sits side on to the desk, so that the face can be seen
    spots.desk = { at: [0.55, tall + 0.032, -1.05], turn: Math.PI, yaw: Math.PI - 0.95, pitch: 0.2, near: 1.02, seat: { front: 0.165, back: { z: -0.185, tilt: 0 }, floor: tall + 0.032 } };
    spots.chairside = { at: [0.55, tall + 0.032, -1.05], turn: 0.1, yaw: 0.2, pitch: 0.14, near: 0.95, seat: { front: 0.165, back: { z: -0.185, tilt: 0 }, floor: tall + 0.032 } };
  }
  // shelf with toys, later books and a guitar
  const sh = things.shelf(stage, accent);
  put(sh, stage === "baby" ? [-0.35, 0, -1.72] : [-0.5, 0, -1.72]);
  g.add(sh, put(shade(0.7, 0.3, 0.5), [sh.position.x, 0.004, -1.72]));
  if (stage === "baby") {
    const t = things.teddy();
    put(t, [0.98, 0, 0.0 - 0.95 + 0.25], [0, -0.3, 0]);
    named.teddy = t;
    g.add(t);
  }
  if (stage === "teen") {
    const gu = things.guitar();
    put(gu, [1.35, 0, -1.72], [-0.14, 0.1, 0.05]);
    g.add(gu, put(shade(0.3, 0.12, 0.4), [1.35, 0.004, -1.7]));
  }
  return { group: g, spots, named };
}

export function kitchen(accent: string, young: boolean): Room {
  const g = new THREE.Group();
  const named: Room["named"] = {};
  const s = shell({ wall: "#e2ddd0", floor: mat("tile", "#cfc6b8", { scale: 0.42, rough: 0.35 }) });
  g.add(s);
  Object.assign(g.userData, s.userData);
  const cab = mat("paint", "#7f9488"), top = mat("marble", "#eceae5"), oak = mat("wood", W.oak), steel = mat("metal", "#b9bcbf");
  for (let i = 0; i < 6; i++) {
    const x = -1.86 + i * 0.6;
    g.add(box(0.585, 0.72, 0.56, cab, [x, 0.48, -1.61], 0.006), box(0.5, 0.62, 0.012, cab, [x, 0.48, -1.325], 0.006), rod(0.006, 0.16, steel, [x + 0.2, 0.66, -1.305]));
  }
  g.add(box(3.7, 0.04, 0.62, top, [-0.36, 0.87, -1.6], 0.006), box(3.7, 0.12, 0.5, mat("paint", "#4d574f"), [-0.36, 0.06, -1.62]));
  const back = flat(3.7, 0.62, mat("tile", "#f0ece2", { scale: 0.1 }), [-0.36, 1.2, -1.895]);
  g.add(back, box(1.7, 0.035, 0.22, oak, [-0.9, 1.56, -1.78]));
  ["#e8e2d6", accent, "#c98f72", "#e8e2d6", "#9aae98"].forEach((c, i) => g.add(lathe([[0.03, 0], [0.042, 0.01], [0.045, 0.09], [0.043, 0.09], [0.038, 0.012]], mat("gloss", c), [-1.55 + i * 0.18, 1.578, -1.78])));
  for (let i = 0; i < 4; i++) g.add(lathe([[0.045, 0], [0.05, 0.02], [0.05, 0.13], [0.043, 0.15], [0.043, 0.17], [0, 0.17]], mat("gloss", ["#d9b77c", "#c77f55", "#8f9f63", "#e9dcc0"][i]!), [-0.6 + i * 0.13, 1.578, -1.78]));
  g.add(put(things.fruit(), [0.35, 0.89, -1.55]), put(things.kettle(), [-0.35, 0.89, -1.6]), put(things.steriliser(), [-1.3, 0.89, -1.6]));
  // fridge with drawings
  g.add(box(0.68, 1.8, 0.64, mat("gloss", "#e9ebea", { rough: 0.3 }), [1.8, 0.9, -1.56], 0.03), box(0.66, 0.006, 0.02, mat("matt", "#8d9090"), [1.8, 1.2, -1.238]), rod(0.01, 0.4, steel, [1.54, 0.9, -1.21]), frame(0.2, 0.26, [1.86, 1.42, -1.234], ART.hills), frame(0.17, 0.2, [1.68, 0.86, -1.234], ART.stars));
  const spots: Room["spots"] = {};
  const table = new THREE.Group();
  if (young) {
    const hc = highchair(mat("cloth", accent, { felt: true }), oak, mat("paint", W.white, { felt: true }));
    put(hc, [0.05, 0, -0.1]);
    g.add(hc, put(shade(0.45, 0.45, 0.5), [0.05, 0.004, -0.1]));
    named.high = hc;
    spots.high = { at: [0.05, 0.547, -0.1], turn: 0, yaw: 0.14, pitch: 0.24, near: 1.0, lift: 0.04, seat: { front: 0.15, back: { z: -0.124, tilt: 0.12, lean: true }, floor: 0.547, board: 0.152, fits: true } };
  } else {
    table.add(box(1.25, 0.035, 0.75, mat("wood", W.oak, { felt: true }), [0, 0.71, 0], 0.012));
    for (const x of [-1, 1]) for (const z of [-1, 1]) table.add(rod(0.022, 0.7, oak, [x * 0.55, 0.35, z * 0.3], [0, 0, 0], 0.03));
    put(table, [0.05, 0, 0.32]);
    g.add(table, put(shade(1.2, 0.7, 0.4), [0.05, 0.004, 0.32]));
    named.table = table;
    const c = things.chair(mat("cloth", accent, { felt: true }), oak);
    put(c, [0.05, 0, -0.22]);
    g.add(c, put(shade(0.4, 0.4, 0.5), [0.05, 0.004, -0.22]));
    named.stool = c;
    c.userData.top = 0.474;
    spots.meal = { at: [0.05, 0.474, -0.22], turn: 0, yaw: 0.12, pitch: 0.2, near: 0.95, lift: 0.1, seat: { front: 0.165, back: { z: -0.142, tilt: 0.12 }, floor: 0.474, board: 0.254 } };
  }
  return { group: g, spots, named };
}

export function bathroom(accent: string, young: boolean): Room {
  const g = new THREE.Group();
  const s = shell({ wall: "#dfe6e6", floor: mat("tile", "#c9cfcf", { scale: 0.3, rough: 0.3 }), tiles: "#eef1ef" });
  g.add(s);
  Object.assign(g.userData, s.userData);
  const named: Room["named"] = {}, spots: Room["spots"] = {};
  const cer = mat("gloss", "#f7f7f4", { rough: 0.08 }), steel = mat("metal", "#c9cccf", { rough: 0.15 });
  const L = young ? 0.8 : 1.5, B = young ? 0.5 : 0.76, H = young ? 0.24 : 0.52, base = young ? 0.55 : 0.04;
  const tub = new THREE.Group();
  const shell2 = (k: number, m: THREE.Material, flipIn: boolean) => {
    const geo = new THREE.CylinderGeometry(1, 0.86, H, 56, 6, true);
    const a = geo.attributes.position!;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i), y = a.getY(i);
      const n = (Math.abs(x) ** 3.2 + Math.abs(z) ** 3.2) ** (1 / 3.2) || 1, r = Math.hypot(x, z);
      a.setXYZ(i, ((x / n) * r * B * k) / 2, y, ((z / n) * r * L * k) / 2);
    }
    geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, m);
    o.castShadow = o.receiveShadow = true;
    void flipIn;
    return o;
  };
  const inner = mat("gloss", young ? "#f4f6f5" : "#f7f7f4", { side: THREE.DoubleSide, rough: 0.12 });
  tub.add(shell2(1, inner, false), shell2(0.93, inner, true));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 12, 64).rotateX(Math.PI / 2), inner);
  const ra = rim.geometry.attributes.position!;
  for (let i = 0; i < ra.count; i++) {
    const x = ra.getX(i), z = ra.getZ(i), n = (Math.abs(x) ** 3.2 + Math.abs(z) ** 3.2) ** (1 / 3.2), r = Math.hypot(x, z);
    ra.setXYZ(i, ((x / n) * r * B) / 2, ra.getY(i) * 0.22, ((z / n) * r * L) / 2);
  }
  rim.geometry.computeVertexNormals();
  rim.position.y = H / 2;
  rim.castShadow = rim.receiveShadow = true;
  tub.add(rim, box(B * 0.84, 0.02, L * 0.84, inner, [0, -H / 2 + 0.01, 0], 0.009));
  put(tub, [0, base + H / 2, -0.25]);
  g.add(tub);
  if (young) {
    g.add(box(0.6, 0.03, 0.95, mat("wood", W.oak), [0, base - 0.016, -0.25]));
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.04, base - 0.03, 0.04, mat("paint", W.white), [x * 0.26, (base - 0.03) / 2, -0.25 + z * 0.42]));
  } else for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(ball(0.035, steel, [x * 0.26, 0.03, -0.25 + z * 0.55]));
  g.add(put(shade(B, L, 0.5), [0, 0.004, -0.25]));
  // water and foam
  const wy = base + H * (young ? 0.66 : 0.62);
  const water = new THREE.Mesh(things.pool(B * 0.92, L * 0.92), new THREE.MeshPhysicalMaterial({ color: "#bfe0e2", roughness: 0.04, transparent: true, opacity: 0.62, specularIntensity: 1 }));
  put(water, [0, wy, -0.25]);
  water.receiveShadow = true;
  named.water = water;
  g.add(water);
  const foam = things.foam(B * 0.9, L * 0.9, young ? 0.045 : 0.085, young ? 0.02 : -0.1);
  put(foam, [0, wy, -0.25]);
  named.foam = foam;
  g.add(foam, put(things.duck(), [B * 0.27, wy + 0.012, -0.25 + L * 0.3], [0, 0.6, 0]));
  named.duck = g.children.at(-1)!;
  // taps, towel, shelf
  g.add(tube([[0, 0.9, -1.88], [0, 0.95, -1.8], [0, 0.93, -1.72], [0, 0.88, -1.7]], 0.014, steel));
  const rail = group(rod(0.008, 0.6, steel, [0, 0, 0], [0, 0, Math.PI / 2]), box(0.44, 0.62, 0.03, mat("rug", accent), [0, -0.3, 0], 0.012));
  put(rail, [0.95, 1.35, -1.84]);
  g.add(rail);
  // basin and mirror
  g.add(box(0.7, 0.16, 0.42, cer, [-1.45, 0.72, -1.68], 0.05), box(0.6, 0.62, 0.36, mat("wood", W.oak), [-1.45, 0.33, -1.7]), tube([[-1.45, 0.8, -1.86], [-1.45, 0.98, -1.84], [-1.45, 0.98, -1.74], [-1.45, 0.94, -1.72]], 0.012, steel));
  g.add(box(0.62, 0.8, 0.02, new THREE.MeshPhysicalMaterial({ color: "#c9d6da", metalness: 0.85, roughness: 0.12 }), [-1.45, 1.45, -1.88], 0.01), box(0.66, 0.84, 0.012, mat("wood", W.oak), [-1.45, 1.45, -1.89], 0.01));
  g.add(put(things.brushes(), [-1.24, 0.8, -1.72]));
  spots.tub = { at: [0, base + 0.03, young ? -0.28 : -0.4], turn: 0, yaw: 0.2, pitch: young ? 0.66 : 0.42, near: young ? 0.95 : 0.95, lift: 0.05 };
  spots.basin = { at: [-0.95, 0, -0.95], turn: 0.25, yaw: 0.0, pitch: 0.1, near: 0.7, lift: 0.18 };
  named.wy = new THREE.Object3D();
  named.wy.position.y = wy;
  return { group: g, spots, named };
}

export function garden(accent: string): Room {
  const g = new THREE.Group();
  const named: Room["named"] = {}, spots: Room["spots"] = {};
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(26, 20).rotateX(-Math.PI / 2), mat("grass", "#7fa348"));
  lawn.receiveShadow = true;
  g.add(lawn, things.blades(5200, 3));
  const u = outside(34, 13, true);
  put(u, [0, 5.6, -11]);
  g.add(u);
  g.userData.view = u.userData.u;
  g.userData.patch = { uSun: { value: 0 } };
  const fence = mat("wood", "#b99872");
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 1.35, 0.025), fence, 60);
  const M = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) inst.setMatrixAt(i, M.makeTranslation(-5.9 + i * 0.2, 0.68 + 0.015 * Math.sin(i * 7), -4.4));
  inst.castShadow = inst.receiveShadow = true;
  g.add(inst);
  const leaf = mat("hedge", "#6f9145"), bark = mat("bark", "#7a5b40");
  for (const [x, z, s] of [[-3.4, -3.7, 0.6], [-2.4, -3.9, 0.5], [2.6, -3.8, 0.62], [3.7, -3.6, 0.5], [-4.4, -3.2, 0.7]] as const) g.add(ball(s, leaf, [x, s * 0.75, z], [1.25, 1, 0.9], 40));
  g.add(rod(0.16, 2.6, bark, [2.5, 1.3, -2.5], [0, 0, 0.03], 0.11));
  for (const [x, y, z, s] of [[2.4, 3, -2.5, 0.95], [3.2, 2.7, -2.7, 0.7], [1.7, 2.8, -2.3, 0.65], [2.6, 3.7, -2.6, 0.7]] as const) g.add(ball(s, leaf, [x, y, z], [1, 0.8, 1], 40));
  // flowers
  const cols = ["#e8b84a", "#e7e2ee", "#d3705a", accent];
  for (let i = 0; i < 42; i++) {
    const x = -4 + ((i * 1.37) % 8), z = -3.1 + 0.35 * Math.sin(i * 5.1);
    g.add(ball(0.035, mat("matt", cols[i % 4]!), [x, 0.2 + 0.05 * Math.sin(i * 3), z], [1, 0.7, 1], 10), rod(0.004, 0.2, leaf, [x, 0.1, z], [0, 0, 0], 0.004, 5));
  }
  const b = ball(0.12, mat("gloss", accent, { rough: 0.4, pattern: "col = mix( col, vec3( .95 ), step( .5, fract( atan( p.x, p.z ) * .955 ) ) );" }), [0.5, 0.12, 0.45]);
  named.ball = b;
  g.add(b);
  spots.lawn = { at: [0, 0.004, 0], turn: 0, yaw: 0.15, pitch: 0.16, lift: 0.02 };
  return { group: g, spots, named };
}

export function clinic(): Room {
  const g = new THREE.Group();
  const s = shell({ wall: "#dde6e8", floor: mat("matt", "#a9b7bb", { rough: 0.4 }) });
  g.add(s);
  Object.assign(g.userData, s.userData);
  const spots: Room["spots"] = {}, named: Room["named"] = {};
  const white = mat("paint", W.white), blue = mat("cloth", "#6f97a8", { felt: true }), steel = mat("metal", "#c2c6c9");
  g.add(box(0.72, 0.1, 1.7, blue, [0, 0.72, -0.5], 0.04), box(0.6, 0.62, 1.4, white, [0, 0.34, -0.5], 0.02), box(0.5, 0.004, 1.72, mat("matt", "#fbfbf9", { felt: true }), [0, 0.773, -0.5], 0.001), put(shade(0.62, 1.42, 0.5), [0, 0.004, -0.5]));
  g.add(frame(0.4, 0.58, [-0.75, 1.65, -1.88], ART.chart), frame(0.34, 0.44, [0.95, 1.6, -1.88], ART.bear));
  g.add(box(1.2, 0.82, 0.45, white, [1.45, 0.41, -1.65], 0.01), box(1.22, 0.03, 0.47, mat("marble", "#e9eaea"), [1.45, 0.835, -1.65]));
  for (let i = 0; i < 4; i++) g.add(lathe([[0.035, 0], [0.04, 0.01], [0.04, 0.1], [0.036, 0.1], [0.036, 0.012]], mat("gloss", ["#e9eef0", "#cfe0e6", "#f2e6d0", "#d9e6da"][i]!), [1.05 + i * 0.13, 0.85, -1.7]));
  // height chart
  g.add(box(0.16, 1.7, 0.008, mat("matt", "#f3e8cf", { pattern: "float m = fract( ( p.y + .85 ) * 10. ); col = mix( col, vec3( .3, .42, .5 ), step( m, .06 ) * step( - .02, p.x ) ); col = mix( col, vec3( .55, .7, .6 ), step( .055, abs( p.x ) ) );" }), [-1.3, 1.0, -1.88], 0.003));
  g.add(rod(0.012, 1.5, steel, [0.62, 0.75, -1.2]), ball(0.09, white, [0.62, 1.5, -1.12], [1, 0.8, 1]));
  spots.couch = { at: [0, 0.775, -0.22], turn: 0, yaw: 0.2, pitch: 0.4, near: 1.0, seat: { front: 0.56, floor: 0.775 } };
  // small babies are looked at lying down
  spots.exam = { at: [0, 0.775, -0.42], turn: 0, yaw: 0.12, pitch: 0.95, near: 1.0 };
  return { group: g, spots, named };
}
void turned;
