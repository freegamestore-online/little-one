import { Color, MeshPhysicalMaterial, ShaderChunk, type IUniform } from "three";
import { grain } from "./noise";

/** Light as it falls on living skin: it goes in, scatters, and comes out redder a little further on. */
const LIGHTS = ShaderChunk.lights_physical_pars_fragment
  .replace(
    "vec3 irradiance = dotNL * directLight.color;",
    `vec3 irradiance = dotNL * directLight.color;
	float rawNL = dot( geometryNormal, directLight.direction );
	vec3 wrapW = vec3( .42, .17, .1 ) * uSoft;
	vec3 wrapD = saturate( ( vec3( rawNL ) + wrapW ) / ( 1. + wrapW ) );
	vec3 softLight = mix( vec3( dotNL ), wrapD * mix( vec3( 1. ), wrapD, .35 ), step( .001, uSoft ) ) * directLight.color;
	softLight += directLight.color * vThin * uSoft * vec3( .9, .16, .07 ) * ( .25 + .75 * pow( saturate( dot( geometryViewDir, - directLight.direction ) ), 3. ) ) * saturate( .3 - rawNL );`,
  )
  .replace("reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );", "reflectedLight.directDiffuse += softLight * diffuseBRDF * ( 1.0 - F );");
if (!LIGHTS.includes("softLight * diffuse")) throw new Error("three changed its skin lighting");

/** Shadows on skin have a warm edge. */
const BEGIN = ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? get(?:Shadow|SunShadow)[^;]*);/g,
  "{ float lit = $1; directLight.color *= pow( vec3( lit ), mix( vec3( 1. ), vec3( .6, .92, 1. ), uSoft ) ); }",
);

const TONES: [number, string][] = [
  [0, "#f2d6cb"],
  [0.25, "#e3bfac"],
  [0.5, "#c69a7c"],
  [0.72, "#936650"],
  [0.88, "#684536"],
  [1, "#472e25"],
];
export function tone(m: number): Color {
  let i = 1;
  while (i < TONES.length - 1 && m > TONES[i]![0]) i++;
  const [a, ca] = TONES[i - 1]!, [b, cb] = TONES[i]!;
  return new Color(ca).lerp(new Color(cb), Math.min(1, Math.max(0, (m - a) / (b - a))));
}

export interface SkinLook {
  melanin: number;
  age: number;
}
export type U = Record<string, IUniform>;

export function skin(): { mat: MeshPhysicalMaterial; u: U } {
  const u: U = {
    uSoft: { value: 1 },
    uTone: { value: tone(0.2) },
    uMel: { value: 0.2 },
    uFlush: { value: 0 }, // crying, fever, running about
    uPale: { value: 0 },
    uYoung: { value: 1 }, // 1 newborn .. 0 grown
    uGrain: { value: grain() },
    uDirt: { value: 0 },
    uSpots: { value: 0 }, // a rash or teenage skin
    uWet: { value: 0 },
    uHair: { value: new Color("#5a3d28") },
    uFuzz: { value: 0.5 }, // how much hair colour shows on the scalp
    uFreck: { value: 0 },
    uTears: { value: 0 },
  };
  const mat = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, specularIntensity: 0.75, sheen: 0.25, sheenRoughness: 0.45, sheenColor: new Color(0.5, 0.36, 0.3) });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aMk; attribute vec4 aMk2; attribute vec2 aUv; attribute vec3 aRest; varying vec4 vMk; varying vec4 vMk2; varying float vThin; varying vec2 vSkin; varying vec3 vRest;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMk = aMk; vMk2 = aMk2; vThin = aMk2.z; vSkin = aUv; vRest = aRest;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec4 vMk; varying vec4 vMk2; varying float vThin; varying vec2 vSkin; varying vec3 vRest;
uniform float uSoft, uMel, uFlush, uPale, uYoung, uDirt, uSpots, uWet, uFuzz, uFreck, uTears; uniform vec3 uTone, uHair; uniform sampler2D uGrain;
float skinGloss, skinShade;`,
      )
      .replace("#include <lights_physical_pars_fragment>", LIGHTS)
      .replace("#include <lights_fragment_begin>", BEGIN)
      .replace(
        "#include <map_fragment>",
        `
	vec4 g1 = texture2D( uGrain, vSkin * 5. );
	vec4 g2 = texture2D( uGrain, vSkin * 23. + .37 );
	vec4 g3 = texture2D( uGrain, vSkin * 61. );
	float lips = smoothstep( .45, .98, vMk.x + ( g3.b - .5 ) * .1 ), lids = vMk.y, blush = vMk.z, nails = smoothstep( .3, .8, vMk2.y );
	float dark = smoothstep( .3, .95, uMel );
	vec3 sk = uTone;
	// blood under the skin: patchy, and strongest in cheeks, nose, ears, hands and feet
	float blood = blush * mix( .5, .85, uYoung ) + ( g1.r - .5 ) * mix( .35, .8, uYoung ) + lids * .3 * uYoung;
	blood += uFlush * ( .45 + .9 * blush + .3 * lids );
	blood -= uPale * .55;
	vec3 red = mix( vec3( 1.02, .72, .66 ), vec3( 1.06, .84, .8 ), dark );
	sk *= pow( red, vec3( clamp( blood, -.4, 1.6 ) ) );
	sk = mix( sk, sk * vec3( .93, .98, 1.02 ), uPale * .8 );
	// uneven tan
	sk *= 1. + ( g2.r - .5 ) * .14 + ( g3.g - .55 ) * .05;
	sk = mix( sk, sk * vec3( .78, .62, .5 ), uFreck * smoothstep( .66, .8, g2.b ) * smoothstep( .15, .7, blush ) );
	float spot = smoothstep( .74, .82, texture2D( uGrain, vSkin * 13. + .11 ).b * .6 + g1.r * .5 );
	sk = mix( sk, sk * vec3( 1.05, .6, .55 ), uSpots * spot * .8 );
	vec3 lipCol = mix( sk * vec3( .93, .56, .56 ), sk * vec3( .9, .68, .7 ), dark );
	lipCol = mix( lipCol, sk * vec3( .9, .8, .9 ), uPale * .6 );
	sk = mix( sk, lipCol, lips * .8 );
	sk = mix( sk, mix( sk, vec3( .93, .72, .68 ), .35 ) * 1.04, nails );
	// hair just under or just out of the skin
	float scalp = smoothstep( .1, mix( .9, .4, step( .9, uFuzz ) ), vMk2.w );
	sk = mix( sk, uHair, scalp * uFuzz * ( mix( .72, .9, step( .9, uFuzz ) ) + .5 * ( g3.b - .5 ) ) );
	float muck = smoothstep( 1.05 - uDirt, 1.35 - uDirt, g1.r * .7 + g2.r * .5 );
	sk = mix( sk, vec3( .16, .1, .06 ), muck * .5 );
	diffuseColor.rgb = sk;
	skinShade = mix( vMk.w, vMk2.x, 1. - uYoung );
	skinGloss = lips;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = mix( .47, .43, 1. - uYoung ) + ( g3.g - .5 ) * .1;
	roughnessFactor = mix( roughnessFactor, .33, lips );
	roughnessFactor = mix( roughnessFactor, .22, nails );
	roughnessFactor = mix( roughnessFactor, .5, scalp );
	roughnessFactor = mix( roughnessFactor, .18, uWet );`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
	{
		float h = ( g3.g * .55 + g3.b * .25 ) * mix( .000025, .00009, 1. - uYoung ) * ( 1. - nails ) + lips * ( texture2D( uGrain, vSkin * vec2( 120., 25. ) ).b ) * .00012;
		vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition );
		vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx );
		float det = dot( dx, r1 );
		vec3 gr = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
		normal = normalize( abs( det ) * normal - gr );
	}`,
      )
      .replace(
        "#include <aomap_fragment>",
        `
	float open = clamp( skinShade, 0., 1. );
	vec3 bounce = pow( vec3( open ), vec3( .75, 1.15, 1.3 ) );
	reflectedLight.indirectDiffuse *= bounce;
	reflectedLight.directDiffuse *= mix( vec3( 1. ), bounce, .55 );
	reflectedLight.indirectSpecular *= open * open;
	reflectedLight.directSpecular *= smoothstep( .25, .8, open );`,
      );
  };
  return { mat, u };
}
