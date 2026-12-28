import { Color, MeshPhysicalMaterial, SphereGeometry, type IUniform } from "three";
import { grain } from "./noise";

/** An eyeball looking along +z, with a clear front that bulges over the iris. */
export function ball(): SphereGeometry {
  const g = new SphereGeometry(1, 48, 40);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.acos(Math.min(1, z));
    const k = 1 + 0.055 * Math.max(0, 1 - (a / 0.66) ** 2);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function eye(): { mat: MeshPhysicalMaterial; u: Record<string, IUniform> } {
  const u: Record<string, IUniform> = {
    uIris: { value: new Color("#5a7186") },
    uIris2: { value: new Color("#8a9aa6") },
    uSize: { value: 0.58 }, // radius of the iris, as an angle
    uPupil: { value: 0.4 },
    uRed: { value: 0 },
    uGrain: { value: grain() },
    uLid: { value: 0.3 }, // height of the upper lid, for the shade under it
    uLow: { value: -0.4 },
    uDeep: { value: 0 }, // older eyes: a darker iris with a clear rim
    uBlue: { value: 0.5 }, // the whites of a baby's eyes are bluish
  };
  const mat = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, specularIntensity: 1, envMapIntensity: 1 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBall; varying vec3 vSee; varying vec3 vHead; uniform mat4 uHeadInv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvBall = position; vSee = ( inverse( modelMatrix ) * vec4( cameraPosition, 1. ) ).xyz - position; vHead = mat3( matrix ) * position;")
      .replace("uniform mat4 uHeadInv;", "uniform mat3 uTurn;")
      .replace("mat3( matrix )", "uTurn");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBall; varying vec3 vSee; varying vec3 vHead; uniform vec3 uIris, uIris2; uniform float uSize, uPupil, uRed, uLid, uLow, uBlue, uDeep; uniform sampler2D uGrain; float eyeShade;")
      .replace(
        "#include <map_fragment>",
        `
	vec3 b = normalize( vBall );
	vec3 see = normalize( vSee );
	float a = acos( clamp( b.z, -1., 1. ) );
	// the iris sits behind the clear front, so it shifts as you look from the side
	vec3 inRay = refract( - see, b, .75 );
	float depth = max( 0., b.z - cos( uSize ) * 0.985 );
	vec3 hit = b + inRay * depth / max( .2, - inRay.z );
	float r = length( hit.xy ) / sin( uSize );
	float ang = atan( hit.y, hit.x ) / 6.2831853;
	float fibre = texture2D( uGrain, vec2( ang * 6., r * .22 ) ).b * .6 + texture2D( uGrain, vec2( ang * 13., r * .35 + .4 ) ).b * .4;
	float ring = smoothstep( .32, .62, r + ( fibre - .5 ) * .25 );
	vec3 iris = mix( uIris2, uIris, ring ) * ( .55 + .95 * fibre );
	iris *= 1. - mix( .72, .86, uDeep ) * smoothstep( mix( .74, .66, uDeep ), 1., r );
	iris = mix( iris, vec3( dot( iris, vec3( .3, .5, .2 ) ) ), .3 * uDeep ) * ( 1. - .3 * uDeep );
	// light through the front pools on the far side of the iris
	iris *= .75 + .7 * smoothstep( .3, -.8, hit.y / sin( uSize ) );
	float pupil = 1. - smoothstep( uPupil - .035, uPupil + .035, r );
	iris = mix( iris, vec3( .004 ), pupil );
	vec3 white = mix( vec3( .8, .76, .73 ), vec3( .74, .78, .84 ), uBlue );
	float vein = texture2D( uGrain, vec2( ang * 9., a * .8 ) ).b;
	white = mix( white, vec3( .72, .3, .27 ), smoothstep( .75, 1.5, a ) * ( .22 + .3 * uRed ) + uRed * .25 * smoothstep( .55, .8, vein ) );
	// a grown iris: threads that run outwards, a paler ruff round the pupil, and colour that is never even
	float th = texture2D( uGrain, vec2( ang * 21., r * .12 + .2 ) ).b, tl = texture2D( uGrain, vec2( ang * 3., .3 + r * .1 ) ).r;
	vec3 grown = mix( uIris, uIris2, smoothstep( .75, .38, r + ( th - .5 ) * .35 ) * .75 );
	grown = mix( vec3( dot( grown, vec3( .3, .5, .2 ) ) ), grown, .72 ) * ( .5 + .75 * th + .5 * ( tl - .5 ) ) * .95;
	grown *= 1. - .8 * smoothstep( .74, 1.02, r );
	grown *= .7 + .75 * smoothstep( .35, -.75, hit.y / sin( uSize ) );
	grown = mix( grown, vec3( .003 ), pupil );
	iris = mix( iris, grown, uDeep );
	white = mix( white, vec3( .74, .7, .67 ) * ( 1. - .12 * smoothstep( .6, 1.3, a ) ), uDeep );
	diffuseColor.rgb = mix( iris, white, smoothstep( mix( .95, .9, uDeep ), mix( 1.09, 1.12, uDeep ), r ) );
	vec3 h = normalize( vHead );
	float up = smoothstep( uLid + .02, uLid - .34, h.y );
	float side = smoothstep( 1.02, .72, abs( h.x ) );
	float low = smoothstep( uLow - .06, uLow + .2, h.y );
	eyeShade = mix( .22, 1., up ) * mix( .45, 1., side ) * mix( .55, 1., low );`,
      )
      .replace(
        "#include <aomap_fragment>",
        `reflectedLight.indirectDiffuse *= eyeShade; reflectedLight.directDiffuse *= mix( .5, 1., eyeShade ) * eyeShade;
	reflectedLight.indirectSpecular *= eyeShade * eyeShade; reflectedLight.directSpecular *= smoothstep( .1, .5, eyeShade );`,
      );
  };
  return { mat, u };
}
