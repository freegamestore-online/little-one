import { Color, MeshPhysicalMaterial, ShaderChunk, Vector4, type IUniform } from "three";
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
    uTeen: { value: 0 }, // 0 up to nine .. 1 from thirteen
    uBeard: { value: 0 },
    uFace: { value: new Vector4(0, 1, 0, 0.06) }, // between the eyes, and how far apart they are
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
uniform float uSoft, uMel, uFlush, uPale, uYoung, uDirt, uSpots, uWet, uFuzz, uFreck, uTears, uTeen, uBeard; uniform vec4 uFace; uniform vec3 uTone, uHair; uniform sampler2D uGrain;
float skinGloss, skinShade, pores, shiny;
float blob( vec3 p, vec3 c, vec3 r ) { vec3 d = ( p - c ) / r; return exp( - dot( d, d ) ); }`,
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
	pores = shiny = 0.;
	if ( uTeen > .001 ) {
		// a face that is growing up has a colour of its own in each part
		vec3 f = ( vRest - uFace.xyz ) / uFace.w; float ax = abs( f.x ); vec3 m = vec3( ax, f.yz );
		float face = smoothstep( -2.6, -1.9, f.y ) * smoothstep( -1.6, -.6, f.z );
		float nose = blob( m, vec3( 0., -.62, .75 ), vec3( .3, .3, .45 ) ), wing = blob( m, vec3( .24, -.72, .45 ), vec3( .13, .15, .3 ) );
		float cheek = blob( m, vec3( .72, -.72, .1 ), vec3( .42, .38, .6 ) ), brow = blob( m, vec3( 0., .95, .2 ), vec3( .8, .42, .7 ) ), chin = blob( m, vec3( 0., -1.75, .3 ), vec3( .3, .25, .5 ) );
		float under = blob( m, vec3( .45, -.24, .1 ), vec3( .3, .1, .4 ) ), socket = blob( m, vec3( .33, .12, .1 ), vec3( .22, .2, .4 ) );
		float mottle = ( g1.r - .5 ) * 1.1 + ( g2.r - .5 ) * .9;
		vec3 t = sk;
		t *= mix( vec3( 1. ), vec3( 1.02, 1.0, .9 ), brow * .6 );
		t *= pow( vec3( 1.02, .8, .77 ), vec3( ( nose * .55 + wing * .8 + cheek * ( .34 + mottle * .8 ) + chin * .3 ) * mix( 1., .5, dark ) ) );
		t *= mix( vec3( 1. ), vec3( .88, .82, .87 ), under * .6 + socket * .15 );
		t *= 1. + mottle * .06 * vec3( .5, 1., 1.1 );
		// a few moles, and the odd spot on forehead, nose and chin
		vec4 g4 = texture2D( uGrain, vSkin * 9. + .61 );
		float mole = smoothstep( .865, .885, texture2D( uGrain, vSkin * 17. + .23 ).b ) * smoothstep( .6, .66, g4.r );
		t = mix( t, t * vec3( .5, .38, .33 ), mole * .75 );
		float zit = smoothstep( .8, .9, texture2D( uGrain, vSkin * 11. + .47 ).b ) * smoothstep( .46, .6, g1.r );
		t = mix( t, t * vec3( 1.02, .66, .62 ), zit * uSpots * 2. * saturate( brow + chin + cheek * .8 + nose ) );
		// the shade of a beard that is only starting
		float beard = uBeard * saturate( blob( m, vec3( .1, -1.05, .5 ), vec3( .42, .1, .4 ) ) + blob( m, vec3( .2, -1.95, .2 ), vec3( .7, .4, .9 ) ) );
		t = mix( t, t * mix( vec3( .74, .76, .8 ), uHair * 1.4, .25 ), beard * ( .45 + .7 * g3.b ) );
		pores = face * saturate( .35 + nose + cheek * .9 + brow * .5 + chin * .5 ) * uTeen;
		shiny = face * saturate( nose + brow * .75 + chin * .5 + wing * .4 ) * uTeen;
		t *= 1. - pores * .16 * smoothstep( .34, .08, texture2D( uGrain, vSkin * 88. ).g );
		sk = mix( sk, t, uTeen );
	}
	sk = mix( sk, sk * vec3( .78, .62, .5 ), uFreck * smoothstep( .66, .8, g2.b ) * smoothstep( .15, .7, blush ) );
	float spot = smoothstep( .74, .82, texture2D( uGrain, vSkin * 13. + .11 ).b * .6 + g1.r * .5 );
	sk = mix( sk, sk * vec3( 1.05, .6, .55 ), uSpots * spot * .8 );
	vec3 lipCol = mix( sk * vec3( .93, .56, .56 ), sk * vec3( .9, .68, .7 ), dark );
	// grown lips are duller, and darker towards the middle
	float crease = texture2D( uGrain, vSkin * vec2( 90., 14. ) + .3 ).b;
	lipCol = mix( lipCol, mix( sk * vec3( .8, .5, .5 ), sk * vec3( .78, .62, .66 ), dark ) * ( .86 + .28 * crease ) * mix( 1., .8, smoothstep( .75, 1., vMk.x ) ), uTeen * .85 );
	lipCol = mix( lipCol, sk * vec3( .9, .8, .9 ), uPale * .6 );
	sk = mix( sk, lipCol, lips * mix( .8, .72, uTeen ) );
	sk = mix( sk, mix( sk, vec3( .93, .72, .68 ), .35 ) * 1.04, nails );
	// hair just under or just out of the skin
	float scalp = smoothstep( .1, mix( .9, .4, step( .9, uFuzz ) ), vMk2.w );
	sk = mix( sk, uHair * ( 1. - .5 * uTeen ), scalp * uFuzz * ( mix( .72, .9, step( .9, uFuzz ) ) + .5 * ( g3.b - .5 ) ) * mix( 1., smoothstep( .2, .8, vMk2.w ), uTeen ) );
	sk = mix( sk, uHair * .5, smoothstep( .3, .85, vMk2.w ) * uTeen * step( .8, uFuzz ) * .92 );
	float muck = smoothstep( 1.05 - uDirt, 1.35 - uDirt, g1.r * .7 + g2.r * .5 );
	muck *= 1. - .72 * uTeen; // the older they are, the less of it stays on the face
	sk = mix( sk, vec3( .16, .1, .06 ), muck * .5 );
	diffuseColor.rgb = sk;
	skinShade = mix( vMk.w, vMk2.x, 1. - uYoung );
	skinGloss = lips;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = mix( .47, .43, 1. - uYoung ) + ( g3.g - .5 ) * .1;
	roughnessFactor += uTeen * .1 - shiny * .17 + ( g2.g - .5 ) * .12 * uTeen;
	roughnessFactor = mix( roughnessFactor, mix( .33, .42, uTeen ), lips );
	roughnessFactor = mix( roughnessFactor, .95, smoothstep( .1, .4, vMk2.w ) * uTeen );
	roughnessFactor = mix( roughnessFactor, .22, nails );
	roughnessFactor = mix( roughnessFactor, mix( .5, .95, uTeen ), scalp );
	roughnessFactor = mix( roughnessFactor, .18, uWet );`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
	{
		float h = ( g3.g * .55 + g3.b * .25 ) * mix( .000025, .00009, 1. - uYoung ) * ( 1. - nails ) + lips * ( texture2D( uGrain, vSkin * vec2( 120., 25. ) ).b ) * .00012;
		if ( uTeen > .001 ) h += pores * smoothstep( 0., .4, texture2D( uGrain, vSkin * 88. ).g ) * .00011 + uTeen * ( g2.g * .00009 + texture2D( uGrain, vSkin * 140. ).b * .00005 );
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
