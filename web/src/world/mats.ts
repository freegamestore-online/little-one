import * as THREE from "three";
import { grain } from "./noise";

export type Kind = "wood" | "paint" | "plaster" | "cloth" | "knit" | "tile" | "boards" | "rug" | "gloss" | "matt" | "metal" | "grass" | "hedge" | "bark" | "marble" | "fur";
const CODE: Record<Kind, string> = {
  // rings stretched along the length of the plank
  wood: `float g = nz( p.yzx * vec3( 9., 9., .9 ) ).r; float f = nz( p.yzx * vec3( 60., 60., 2.4 ) ).b;
	float ring = .5 + .5 * sin( ( p.y * 60. + p.z * 45. ) + g * 16. );
	col *= .8 + .2 * g + .16 * ring + .14 * f; bump = f * .00025 + ring * .0001; ro += ( f - .5 ) * .15;`,
  boards: `float bw = .135; float row = floor( p.z / bw ); float off = fract( sin( row * 12.7 ) * 431.7 ); float len = 1.35; float cell = floor( p.x / len + off );
	float id = fract( sin( row * 7.1 + cell * 31.3 ) * 951.1 ); vec3 q = p + vec3( id * 7., 0., id * 3. );
	float g = nz( vec3( q.z * 8., 0., q.x * .8 ).zyx ).r; float f = nz( vec3( q.x * 2.2, 0., q.z * 55. ) ).b; float ring = .5 + .5 * sin( q.z * 90. + g * 22. );
	col *= ( .72 + .36 * id ) * ( .78 + .16 * ring + .2 * g + .14 * f );
	vec2 e = vec2( fract( p.x / len + off ) * len, fract( p.z / bw ) * bw ); vec2 aw = fwidth( e ) + .0012; float gap = min( smoothstep( 0., aw.y, min( e.y, bw - e.y ) ), smoothstep( 0., aw.x, min( e.x, len - e.x ) ) );
	col *= mix( .45, 1., gap ); bump = gap * .0008 + f * .0002; ro += ( f - .5 ) * .18;`,
  paint: `float f = nz( p * 14. ).b; col *= .96 + .07 * f; bump = f * .00012;`,
  plaster: `float g = nz( p * 1.1 ).r, f = nz( p * 22. ).b; col *= .94 + .1 * g; bump = f * .0004;`,
  cloth: `vec4 w = nz( p * 14. ); vec4 b = nz( p * vec3( 1.1, .8, .6 ) ); float seen = smoothstep( .0016, .0004, length( fwidth( p ) ) ); w.a = mix( .5, w.a, seen ); col *= .86 + .14 * w.a + .07 * w.b; bump = w.a * .00022 + w.b * .0001 + b.r * .0035;`,
  knit: `vec2 k = vec2( p.x + p.y * .3, p.z + p.y * .9 ) * 420.; float s = abs( sin( k.x * .5 + .9 * abs( sin( k.y * .5 ) ) ) ); float fz = nz( p * 40. ).b; col *= .62 + .42 * s + .12 * fz; bump = s * .0009 + fz * .0003;`,
  tile: `vec3 a = abs( normalize( vON ) ); vec2 q = a.z > .5 ? p.xy : ( a.x > .5 ? p.zy : p.xz ); q /= uScale; vec2 c = floor( q ); vec2 e = fract( q ); vec2 aw = fwidth( q ) + .012; float gap = smoothstep( .008, .008 + aw.x, min( e.x, 1. - e.x ) ) * smoothstep( .008, .008 + aw.y, min( e.y, 1. - e.y ) );
	float id = fract( sin( dot( c, vec2( 12.9, 78.2 ) ) ) * 43758. ); col *= .95 + .08 * id; col = mix( vec3( .55, .54, .52 ), col, gap ); bump = gap * .0012 + nz( p * 3. ).r * .0015; ro = mix( .8, ro, gap );`,
  rug: `float f = nz( p * 30. ).b, g = nz( p * 7. ).r, h = nz( p * 11. ).g; col *= .58 + .45 * f + .22 * g; bump = f * .004 + h * .003;`,
  gloss: ``,
  matt: `float f = nz( p * 30. ).b; col *= .97 + .05 * f; bump = f * .00008;`,
  metal: `float f = nz( vec3( p.x * 3., p.y * 80., p.z * 3. ) ).b; ro += ( f - .5 ) * .12;`,
  grass: `float f = nz( p * 9. ).b, g = nz( p * .7 ).r, h = nz( p * 31. ).b; col *= ( .45 + .6 * f + .35 * h ) * ( .7 + .55 * g ); col.r *= .9 + .35 * g; bump = f * .012 + h * .006;`,
  hedge: `float f = nz( p * 7. ).g, g = nz( p * 1.5 ).r, h = nz( p * 17. ).g; col *= ( .25 + .8 * f * h + .2 * h ) * ( .6 + .7 * g ); bump = f * .02 + h * .01;`,
  bark: `float f = nz( vec3( p.x * 9., p.y * 1.6, p.z * 9. ) ).r; col *= .45 + .9 * f; bump = f * .012;`,
  marble: `float g = nz( p * .9 ).r, h = nz( p * 2.3 + g ).r; float v = smoothstep( .06, 0., abs( h - .5 ) ); col *= 1. - v * .22 - .08 * g;`,
  fur: `float f = nz( p * 48. ).b, g = nz( p * 9. ).r; col *= .6 + .5 * f + .15 * g; bump = f * .0035 + g * .004;`,
};
const ROUGH: Record<Kind, number> = { wood: 0.55, paint: 0.5, plaster: 0.95, cloth: 0.95, knit: 1, tile: 0.18, boards: 0.42, rug: 1, gloss: 0.15, matt: 0.75, metal: 0.3, grass: 0.95, hedge: 0.9, bark: 1, marble: 0.2, fur: 1 };

export interface MatOpts { rough?: number; scale?: number; sheen?: number; side?: THREE.Side; glow?: string; pattern?: string; color2?: string; felt?: boolean }

/** The child as a few balls, so that seats, cushions and trays darken where the body is close to them. */
export const FELT = 18;
export const BODY = { uBody: { value: Array.from({ length: FELT }, () => new THREE.Vector4(0, -9, 0, 0)) } };
const NEAR = `{ vec3 wn = normalize( inverseTransformDirection( normal, viewMatrix ) ); float o = 1.; for ( int i = 0; i < ${FELT}; i ++ ) { vec3 d = uBody[ i ].xyz - vWP; float l2 = dot( d, d ), r = uBody[ i ].w; float c = .25 + .75 * dot( d, wn ) / sqrt( l2 ); o *= 1. - .82 * clamp( c * r * r / l2, 0., 1. ); }\n reflectedLight.indirectDiffuse *= vec3( pow( o, .85 ), o, pow( o, 1.05 ) ); reflectedLight.directDiffuse *= mix( 1., o, .75 ); reflectedLight.indirectSpecular *= o; sheenSpecularIndirect *= o; }`;

export function mat(kind: Kind, color: string, o: MatOpts = {}): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? ROUGH[kind], metalness: kind === "metal" ? 0.9 : 0, side: o.side ?? THREE.FrontSide });
  if (kind === "knit" || kind === "cloth" || kind === "fur" || kind === "rug") {
    m.sheen = o.sheen ?? 0.35;
    m.sheenRoughness = 0.6;
    m.sheenColor = new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35);
    m.specularIntensity = 0.3;
  }
  if (kind === "gloss" || kind === "tile") m.clearcoat = 0.4;
  const u = { uGrain: { value: grain() }, uScale: { value: o.scale ?? 0.15 }, uB: { value: new THREE.Color(o.color2 ?? color) } };
  m.customProgramCacheKey = () => kind + (o.pattern ?? "") + (o.felt ? "felt" : "");
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (o.felt) {
      s.uniforms.uBody = BODY.uBody;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <project_vertex>", "#include <project_vertex>\nvWP = ( modelMatrix * vec4( transformed, 1. ) ).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWP; uniform vec4 uBody[ ${FELT} ];`).replace("#include <aomap_fragment>", m.sheen > 0 ? NEAR : NEAR.replace("sheenSpecularIndirect *= o;", ""));
    }
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vO, vON;").replace("#include <uv_vertex>", "vO = position; vON = normal;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vO, vON; uniform sampler2D uGrain; uniform float uScale; uniform vec3 uB; float bump, ro;
vec4 nz( vec3 q ) { vec3 w = pow( abs( normalize( vON ) ), vec3( 4. ) ); w /= w.x + w.y + w.z; return texture2D( uGrain, q.zy ) * w.x + texture2D( uGrain, q.xz ) * w.y + texture2D( uGrain, q.xy ) * w.z; }`)
      .replace("#include <map_fragment>", `vec3 p = vO; vec3 col = diffuseColor.rgb; bump = 0.; ro = roughness;\n${o.pattern ?? ""}\n${CODE[kind]}\ndiffuseColor.rgb = col;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp( ro, .04, 1. );")
      .replace("#include <normal_fragment_maps>", `
	{
		vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition );
		vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx );
		float det = dot( dx, r1 ) * faceDirection;
		vec3 gr = sign( det ) * ( dFdx( bump ) * r1 + dFdy( bump ) * r2 );
		vec3 nn = abs( det ) * normal - gr;
		// far away the bumps are smaller than a pixel, so they fade
		float far = smoothstep( .0035, .0008, length( dx ) );
		normal = normalize( mix( normal, normalize( nn ), far ) );
	}`);
  };
  return m;
}

/** A soft patch of shade where something stands. */
export function shade(w: number, d: number, dark = 0.5, soft = 0.12): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w + soft * 2, d + soft * 2);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { uS: { value: new THREE.Vector4(w / 2, d / 2, soft, dark) } },
    vertexShader: "varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }",
    fragmentShader: "varying vec2 v; uniform vec4 uS; void main() { vec2 q = smoothstep( uS.xy + uS.z, uS.xy - uS.z, abs( v ) ); gl_FragColor = vec4( .06, .035, .02, q.x * q.y * uS.w ); }",
  });
  const o = new THREE.Mesh(g, m);
  o.renderOrder = 1;
  return o;
}
