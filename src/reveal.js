import * as THREE from 'three';

// Global wavefront reveal. The wave starts at the plaza and sweeps outward.
// Distances are world units; the sky shader maps angular distance into [900, 1205].
export const REVEAL = {
  origin: new THREE.Vector3(0, 2.5, 0),
  wireEnd: 200,
  clayEnd: 380,
  grayEnd: 560,
  colorEnd: 900,
  maxR: 3400,
  duration: 20.0,
};

export const revealUniforms = {
  uRvRadius: { value: 0 },
  uRvOrigin: { value: REVEAL.origin.clone() },
  uRvCam: { value: new THREE.Vector3(0, 80, 200) },
  uRvTime: { value: 0 },
  uRvWireEnd: { value: REVEAL.wireEnd },
  uRvClayEnd: { value: REVEAL.clayEnd },
  uRvGrayEnd: { value: REVEAL.grayEnd },
  uRvColorEnd: { value: REVEAL.colorEnd },
};

// Fast, decelerating spatial wavefront (ease-out power curve).
export function revealRadiusAt(t) {
  const u = THREE.MathUtils.clamp(t / REVEAL.duration, 0, 1);
  const e = 1.0 - Math.pow(1.0 - u, 1.25);
  return REVEAL.maxR * e;
}

const RVT_VERTEX_COMMON = /* glsl */`
varying vec3 vRvWorld;
varying vec3 vRvN;
`;

const RVT_VERTEX_MAIN = /* glsl */`
#include <project_vertex>
vec4 rvWP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  rvWP = instanceMatrix * rvWP;
  vRvN = normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * objectNormal );
#else
  vRvN = normalize( mat3( modelMatrix ) * objectNormal );
#endif
vRvWorld = ( modelMatrix * rvWP ).xyz;
`;

const RVT_FRAGMENT_COMMON = /* glsl */`
varying vec3 vRvWorld;
varying vec3 vRvN;
uniform float uRvRadius;
uniform vec3 uRvOrigin;
uniform vec3 uRvCam;
uniform float uRvTime;
uniform float uRvWireEnd;
uniform float uRvClayEnd;
uniform float uRvGrayEnd;
uniform float uRvColorEnd;
uniform float uRvBaseAlpha;

float rvHash21( vec2 p ) {
  p = fract( p * vec2( 123.34, 456.21 ) );
  p += dot( p, p + 45.32 );
  return fract( p.x * p.y );
}

float rvGridLine( vec2 uv, float cell ) {
  vec2 q = uv / cell;
  vec2 f = abs( fract( q ) - 0.5 );
  vec2 w = min( fwidth( q ) * 1.35, vec2( 0.16 ) );
  float lx = 1.0 - smoothstep( 0.5 - w.x, 0.5, f.x );
  float ly = 1.0 - smoothstep( 0.5 - w.y, 0.5, f.y );
  return max( lx, ly );
}
`;

const RVT_FRAGMENT_MICRO = /* glsl */`
vec2 mv = triUV / 1.55;
vec2 mid = floor( mv );
vec2 mf = fract( mv );
float mh1 = rvHash21( mid );
float mh2 = rvHash21( mid + 19.7 );
float mh3 = rvHash21( mid * 1.7 + 5.1 );
float mlit = step( 0.60, mh1 );
float msz = mix( 0.24, 0.42, mh2 );
float mdot = smoothstep( msz, msz * 0.42, length( mf - 0.5 ) );
vec3 mcol = mix( vec3( 1.0, 0.58, 0.24 ), vec3( 0.34, 0.88, 1.0 ), step( 0.78, mh3 ) );
float mglow = 1.25 + 1.5 * mh2;
rvNormal += mcol * mdot * mlit * mglow;
// fine armor plating seams
rvNormal *= 1.0 - 0.24 * rvGridLine( triUV, 9.5 );
`;

function makeFragmentBlock(micro) {
  return /* glsl */`
float rvDist = length( vRvWorld - uRvOrigin );
float rvPhase = uRvRadius - rvDist;
if ( rvPhase < 0.0 ) discard;

float rvClay  = smoothstep( uRvWireEnd - 6.0, uRvWireEnd + 6.0, rvPhase );
float rvGray  = smoothstep( uRvClayEnd - 8.0, uRvClayEnd + 8.0, rvPhase );
float rvColor = smoothstep( uRvGrayEnd - 9.0, uRvColorEnd, rvPhase );

vec3 rvNormal = totalDiffuse + totalSpecular + totalEmissiveRadiance;

vec3 wp = vRvWorld;
vec3 wn = normalize( vRvN );
vec2 triUV;
if ( abs( wn.y ) > 0.5 ) triUV = wp.xz;
else if ( abs( wn.x ) > 0.5 ) triUV = wp.zy;
else triUV = wp.xy;

${micro ? RVT_FRAGMENT_MICRO : ''}

float rvLum = dot( rvNormal, vec3( 0.2126, 0.7152, 0.0722 ) );

// --- stage 1: self-drawing cyan-white blueprint wireframe ---
float rvLineA = rvGridLine( triUV, 3.2 );
float rvLineB = rvGridLine( triUV, 12.8 );
float rvLineC = rvGridLine( triUV + vec2( 1.6, 1.6 ), 6.4 );
vec3 rvView = normalize( uRvCam - wp );
float rvNDV = clamp( dot( wn, rvView ), 0.0, 1.0 );
float rvRim = pow( 1.0 - rvNDV, 2.6 );
float rvPulse = 0.75 + 0.25 * sin( uRvTime * 3.0 + dot( triUV, vec2( 0.21, 0.17 ) ) );
vec3 wireCol = vec3( 0.010, 0.040, 0.058 );
wireCol += vec3( 0.07, 0.30, 0.36 ) * rvRim * 0.75;
wireCol += vec3( 0.50, 0.94, 1.0 ) * ( rvLineA * 0.55 + rvLineC * 0.55 + rvLineB * 1.10 ) * ( 1.3 + 1.5 * rvRim ) * rvPulse;
wireCol += vec3( 0.45, 0.86, 0.95 ) * rvRim * 0.55;

// --- stage 2: matte white clay geometry ---
float rvClayShade = clamp( rvLum * 1.12, 0.0, 1.0 );
vec3 clayCol = vec3( 0.84, 0.88, 0.93 ) * ( 0.10 + 0.90 * rvClayShade );
clayCol += vec3( 0.20 ) * rvRim * 0.5;

// --- stage 3: grayscale textures / gray lighting ---
float gv = clamp( rvLum * 1.08, 0.0, 2.6 );
vec3 grayCol = vec3( gv ) * vec3( 1.10, 1.11, 1.14 );
grayCol *= 1.0 - 0.12 * rvGridLine( triUV, 12.8 );

// --- stage chain ---
vec3 rvCol = wireCol;
rvCol = mix( rvCol, clayCol, rvClay );
rvCol = mix( rvCol, grayCol, rvGray );
rvCol = mix( rvCol, rvNormal, rvColor );

// transparency ladder: opaque blueprint/clay -> glass in full color
diffuseColor.a = mix( 1.0, uRvBaseAlpha, rvColor );

float rvFogMask = rvColor;
`;
}

const RVT_FOG = /* glsl */`
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * rvFogMask );
#endif
`;

export function injectReveal(material, opts = {}) {
  const { micro = false, baseAlpha = material.opacity !== undefined ? material.opacity : 1, key = '' } = opts;
  material.userData.reveal = true;
  material.onBeforeCompile = (shader /*, renderer */) => {
    shader.uniforms.uRvRadius = revealUniforms.uRvRadius;
    shader.uniforms.uRvOrigin = revealUniforms.uRvOrigin;
    shader.uniforms.uRvCam = revealUniforms.uRvCam;
    shader.uniforms.uRvTime = revealUniforms.uRvTime;
    shader.uniforms.uRvWireEnd = revealUniforms.uRvWireEnd;
    shader.uniforms.uRvClayEnd = revealUniforms.uRvClayEnd;
    shader.uniforms.uRvGrayEnd = revealUniforms.uRvGrayEnd;
    shader.uniforms.uRvColorEnd = revealUniforms.uRvColorEnd;
    shader.uniforms.uRvBaseAlpha = { value: baseAlpha };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${RVT_VERTEX_COMMON}`)
      .replace('#include <project_vertex>', RVT_VERTEX_MAIN);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RVT_FRAGMENT_COMMON}`)
      .replace(
        'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',
        `${makeFragmentBlock(micro)}\nvec3 outgoingLight = rvCol;`
      )
      .replace('#include <fog_fragment>', RVT_FOG);
  };
  material.customProgramCacheKey = () => `rv-${micro ? 'm' : 's'}-${baseAlpha.toFixed(2)}-${key}`;
  return material;
}

// Additive cyan-white wire overlay for EdgesGeometry: self-draws as the wave passes,
// glows brightest at the wavefront, then dissolves into the clay stage.
export function createWireMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRvRadius: revealUniforms.uRvRadius,
      uRvOrigin: revealUniforms.uRvOrigin,
      uRvWireEnd: revealUniforms.uRvWireEnd,
      uRvColorStart: revealUniforms.uRvGrayEnd,
      uRvTime: revealUniforms.uRvTime,
    },
    vertexShader: /* glsl */`
      uniform float uRvRadius;
      uniform vec3 uRvOrigin;
      varying float vRvPhase;
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        vRvPhase = uRvRadius - length( wp.xyz - uRvOrigin );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uRvWireEnd;
      uniform float uRvTime;
      varying float vRvPhase;
      void main() {
        if ( vRvPhase < 0.0 ) discard;
        float grow = smoothstep( 0.0, 7.0, vRvPhase );
        float fade = 1.0 - smoothstep( uRvWireEnd - 8.0, uRvWireEnd + 9.0, vRvPhase );
        float pulse = 0.8 + 0.2 * sin( uRvTime * 5.0 + vRvPhase * 0.08 );
        float a = grow * fade * pulse;
        if ( a < 0.01 ) discard;
        gl_FragColor = vec4( vec3( 0.42, 0.92, 1.0 ) * 2.1, a );
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}