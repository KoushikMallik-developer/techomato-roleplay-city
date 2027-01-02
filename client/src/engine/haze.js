// Air between the eye and the things: it takes the colour of the sky in that direction, glows towards the low sun, lies thicker over the ground than on the
// hills, and is mist in the early morning. three.js knows only one grey for all directions, so its fog is replaced here, for every material at once.
import * as THREE from 'three';
// one list of numbers that all materials share: [where the sun is, how strong the glow], [colour of the glow, mist], [density, height of the haze, height of the mist, how high zero lies],
// [how far the shadows of the clouds have drifted, x and z, how dark they are, nothing]
export const HAZE = new Float32Array([0, 1, 0, 0.2, 1, 0.9, 0.8, 0, 0.00012, 420, 26, 0, 0, 0, 0, 0]);
const C = THREE.ShaderChunk;
C.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vFogRay;
#endif`;
C.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z; vFogRay = mvPosition.xyz * mat3( viewMatrix );
#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogRay; uniform float fogNear, fogFar; uniform vec4 fogAir[4];
  float shadeH( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
  float shadeN( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( shadeH( i ), shadeH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( shadeH( i + vec2( 0.0, 1.0 ) ), shadeH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
  // clouds in front of the sun: large soft patches that wander over the land
  float cloudShade() { if ( fogAir[3].z <= 0.0 ) return 1.0; vec2 p = ( cameraPosition.xz + vFogRay.xz - fogAir[3].xy ) / 640.0 + 300.0; float n = shadeN( p ) * 0.62 + shadeN( p * 2.3 + 7.0 ) * 0.27 + shadeN( p * 5.1 + 3.0 ) * 0.11; return 1.0 - fogAir[3].z * smoothstep( 0.5, 0.66, n ); }
  // how much air lies on the way: it gets thinner upwards by the height h
  float airOn( float d, float up, float h, float y0 ) { float k = up * d / h; return d * exp( - clamp( y0 / h, - 1.0, 60.0 ) ) * ( abs( k ) < 0.001 ? 1.0 : ( 1.0 - exp( - clamp( k, - 20.0, 60.0 ) ) ) / k ); }
#endif`;
C.fog_fragment = `#ifdef USE_FOG
  float fogLong = length( vFogRay ); vec3 fogDir = vFogRay / max( fogLong, 0.001 ); float fogY = cameraPosition.y - fogAir[2].w;
  float fogA = airOn( fogLong, fogDir.y, fogAir[2].y, fogY ) * fogAir[2].x + airOn( fogLong, fogDir.y, fogAir[2].z, fogY ) * fogAir[1].w;
  float fogFactor = 1.0 - exp( - fogA ); fogFactor = max( fogFactor, smoothstep( fogFar * 0.6, fogFar, fogLong ) );
  float fogSun = pow( max( dot( fogDir, fogAir[0].xyz ), 0.0 ), 6.0 ) * fogAir[0].w;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, fogAir[1].rgb, fogSun ), fogFactor );
#endif`;
C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_FOG ) && UNROLLED_LOOP_INDEX == 0
			directLight.color *= cloudShade();
		#endif`);
THREE.UniformsLib.fog.fogAir = { value: HAZE }; for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms?.fogColor) s.uniforms.fogAir = { value: HAZE };
