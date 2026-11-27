/* A small WebGL2 renderer: one sun with soft shadows, studio reflections,
   painted patterns drawn in the shader, glass, and steam. */
(function () {
  'use strict';
  const SJ = window.SJ;
  const { M4, V } = SJ;

  const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
`;

  const DEPTH_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uModel;
uniform mat4 uLightVP;
void main() { gl_Position = uLightVP * uModel * vec4(aPos, 1.0); }
`;
  const DEPTH_FS = `#version 300 es
precision mediump float;
void main() {}
`;

  const LIT_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aExtra;
uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform mat3 uNormalMat;
uniform float uNormalBias;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vObj;
out float vExtra;
out vec4 vShadow;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = uNormalMat * aNormal;
  vObj = aPos;
  vExtra = aExtra;
  vShadow = uLightVP * vec4(w.xyz + normalize(vNormal) * uNormalBias, 1.0);
  gl_Position = uViewProj * w;
}
`;

  const LIT_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;

in vec3 vWorld;
in vec3 vNormal;
in vec3 vObj;
in float vExtra;
in vec4 vShadow;
out vec4 outColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFillDir;
uniform vec3 uFillColor;
uniform vec3 uPointPos[4];
uniform vec3 uPointColor[4];
uniform sampler2DShadow uShadowMap;
uniform float uShadowTexel;
uniform float uShadowStrength;

uniform vec3 uColor;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uRough;
uniform float uMetal;
uniform float uEmissive;
uniform float uAlpha;
uniform int uPattern;
uniform vec4 uParams;
uniform bool uTwoSided;
uniform bool uGlass;

const float PI = 3.14159265;
${NOISE}
/* 1 inside a signed distance, 0 outside, with a soft edge */
float fill(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
float oval(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
float dot2(vec2 v) { return dot(v, v); }
float heart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot2(p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}

/* Multani style brushwork around a cup */
void cupPaint(inout vec3 base) {
  vec3 glaze = base;
  float y = vObj.y;
  float aa = max(fwidth(y), length(fwidth(vObj.xz))) * 0.9 + 0.001;
  float y0 = uParams.x, y1 = uParams.y, reps = uParams.z, rim = uParams.w;
  if (vExtra > 0.5 && vExtra < 1.5) {
    base = mix(base, uColor2, fill(abs(y - y0) - 0.017, aa));
    base = mix(base, uColor2, fill(abs(y - y1) - 0.017, aa));
    base = mix(base, uColor3, fill(abs(y - y0 + 0.06) - 0.012, aa));
    base = mix(base, uColor3, fill(abs(y - y1 - 0.06) - 0.012, aa));
    float h = y1 - y0;
    float r = length(vObj.xz);
    float cell = 2.0 * PI * r / reps;
    float u = fract(atan(vObj.z, vObj.x) / (2.0 * PI) * reps) - 0.5;
    vec2 q = vec2(u * cell, y - (y0 + y1) * 0.5);
    if (abs(q.y) < h * 0.5 - 0.02) {
      float d = length(q);
      float a = atan(q.y, q.x);
      float R = h * 0.4;
      float vine = abs(q.y - sin(q.x / cell * 2.0 * PI) * h * 0.2) - 0.011;
      base = mix(base, uColor2, fill(vine, aa) * step(R * 1.08, d));
      base = mix(base, uColor2, fill(d - R * (0.68 + 0.32 * abs(cos(a * 4.0))), aa));
      base = mix(base, glaze, fill(d - R * 0.46, aa));
      base = mix(base, uColor3, fill(d - R * 0.32, aa));
      base = mix(base, uColor2, fill(d - R * 0.12, aa));
      vec2 l = vec2(abs(q.x) - cell * 0.5, q.y);
      float leafA = oval(turn(l - vec2(-0.02, h * 0.22), 0.75), vec2(h * 0.19, h * 0.08));
      float leafB = oval(turn(l - vec2(-0.02, -h * 0.22), -0.75), vec2(h * 0.19, h * 0.08));
      base = mix(base, uColor3, fill(min(leafA, leafB), aa));
      base = mix(base, uColor2, fill(length(l) - h * 0.07, aa));
    }
    base = mix(base, uColor2, fill(abs(y - 0.19) - 0.014, aa));
  }
  base = mix(base, uColor2, fill(abs(y - rim) - 0.026, aa));
}

/* Painted ring on saucers and plates */
void platePaint(inout vec3 base) {
  if (vExtra > 2.5) { base = uColor2; return; }
  if (vExtra < 0.5 || vExtra > 1.5) return;
  float r = length(vObj.xz);
  float aa = length(fwidth(vObj.xz)) * 0.9 + 0.001;
  float inner = uParams.x, outer = uParams.y, reps = uParams.z;
  base = mix(base, uColor2, fill(abs(r - outer) - 0.016, aa));
  base = mix(base, uColor2, fill(abs(r - inner) - 0.012, aa));
  float mid = (inner + outer) * 0.5, h = outer - inner;
  float u = fract(atan(vObj.z, vObj.x) / (2.0 * PI) * reps) - 0.5;
  vec2 q = vec2(u * 2.0 * PI * mid / reps, r - mid);
  base = mix(base, uColor2, fill(oval(q, vec2(h * 0.17, h * 0.36)), aa));
  vec2 q2 = vec2(abs(q.x) - PI * mid / reps, q.y);
  base = mix(base, uColor3, fill(length(q2) - h * 0.15, aa));
}

/* The surface of a drink, seen from above */
void drinkTop(inout vec3 base, inout float rough) {
  float R = uParams.x;
  int art = int(uParams.y + 0.5);
  vec2 p = vec2(vObj.x, -vObj.z) / R;
  float d = length(p);
  float n = fbm(p * 5.0 + 3.0);
  float aa = fwidth(p.x) + fwidth(p.y) + 0.002;
  vec3 crema = vec3(0.68, 0.43, 0.22);
  vec3 foam = vec3(0.96, 0.90, 0.80);
  if (art == 0) {
    float s = fbm(p * 3.0 + vec2(fbm(p * 2.2) * 2.4));
    base = mix(vec3(0.50, 0.27, 0.10), vec3(0.78, 0.53, 0.27), smoothstep(0.32, 0.66, s));
    base = mix(base, vec3(0.30, 0.15, 0.06), smoothstep(0.76, 1.0, d));
    rough = 0.35;
  } else if (art == 1 || art == 2) {
    base = mix(crema, vec3(0.47, 0.26, 0.12), smoothstep(0.35, 1.0, d)) * (0.9 + 0.2 * n);
    vec2 w = p + (vec2(noise(p * 6.0), noise(p * 6.0 + 9.0)) - 0.5) * 0.035;
    if (art == 1) {
      float shape = 1.0;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float halfW = 0.64 - fi * 0.072;
        float x = abs(w.x) / halfW;
        if (x < 1.0) {
          float yc = -0.52 + fi * 0.178 + 0.2 * x * x;
          shape = min(shape, abs(w.y - yc) - 0.058 * (1.0 - x * x * x));
        }
      }
      base = mix(base, foam, fill(shape, aa));
      base = mix(base, foam, fill(heart((w - vec2(0.0, 0.47)) / 0.3) * 0.3, aa));
      float stem = abs(w.x) - 0.016;
      base = mix(base, crema, fill(stem, aa) * step(-0.56, w.y) * step(w.y, 0.5));
      base = mix(base, foam, fill(stem + 0.004, aa) * step(-0.76, w.y) * step(w.y, -0.5));
    } else {
      float h = heart((w - vec2(0.0, -0.56)) / 1.06) * 1.06;
      base = mix(base, foam, fill(h, aa));
      base = mix(base, mix(foam, crema, 0.55), fill(abs(h + 0.085) - 0.014, aa));
      base = mix(base, mix(foam, crema, 0.4), fill(abs(h + 0.17) - 0.01, aa));
      base = mix(base, foam, 0.55 * fill(abs(d - 0.84) - 0.018, aa));
    }
    rough = 0.55;
  } else if (art == 3) {
    base = foam * (0.93 + 0.12 * n);
    base = mix(base, crema, smoothstep(0.74, 0.97, d + (n - 0.5) * 0.18));
    float dust = step(0.56, noise(p * 34.0)) * smoothstep(0.36, 0.62, fbm(p * 2.4 + 7.0));
    dust *= 1.0 - smoothstep(0.5, 0.74, d);
    base = mix(base, vec3(0.38, 0.19, 0.09), dust * 0.9);
    rough = 0.85;
  } else if (art == 4) {
    base = vec3(0.88, 0.57, 0.58) * (0.93 + 0.14 * n);
    base = mix(base, vec3(0.95, 0.76, 0.72), smoothstep(0.55, 0.75, fbm(p * 2.0 + vec2(fbm(p) * 3.0))));
    vec2 g = floor(p * 12.0);
    float k = hash(g + 3.0);
    if (k > 0.74 && d < 0.6) {
      vec2 off = vec2(hash(g + 11.0), hash(g + 23.0)) - 0.5;
      float fleck = fill(oval(turn(fract(p * 12.0) - 0.5 - off * 0.3, k * 20.0), vec2(0.36, 0.2)), aa * 12.0);
      vec3 nut = hash(g + 7.0) > 0.35 ? vec3(0.46, 0.58, 0.2) : vec3(0.93, 0.84, 0.62);
      base = mix(base, nut, fleck);
    }
    rough = 0.5;
  } else {
    base = mix(vec3(0.17, 0.08, 0.03), vec3(0.55, 0.27, 0.07), smoothstep(0.62, 1.0, d));
    rough = 0.08;
  }
}

vec3 starTile(vec2 t, vec3 ground, vec3 starA, vec3 starB) {
  vec2 f = fract(t) - 0.5;
  float aa = (fwidth(t.x) + fwidth(t.y)) * 0.7 + 0.001;
  float sq = max(abs(f.x), abs(f.y)) - 0.29;
  float di = (abs(f.x) + abs(f.y)) * 0.7071 - 0.29;
  float alt = mod(floor(t.x) + floor(t.y), 2.0);
  vec3 c = mix(ground, mix(starA, starB, alt), fill(min(sq, di), aa));
  c = mix(c, ground, fill(length(f) - 0.14, aa));
  c = mix(c, starA, fill(length(f) - 0.065, aa));
  vec2 k = abs(f) - 0.5;
  c = mix(c, starB, fill(abs(k.x) + abs(k.y) - 0.13, aa));
  c = mix(c, ground * 0.8, 1.0 - smoothstep(0.0, 0.012 + aa, 0.5 - max(abs(f.x), abs(f.y))));
  return c;
}

void applyPattern(inout vec3 base, inout float rough, inout float emissive) {
  if (uPattern == 0) return;
  if (uPattern == 1) { cupPaint(base); return; }
  if (uPattern == 2) { platePaint(base); return; }
  if (uPattern == 3) { drinkTop(base, rough); return; }
  if (uPattern == 4) {
    float g = fbm(vec2(vObj.x * 1.6, (vObj.y + vObj.z) * 17.0));
    base = mix(uColor, uColor2, smoothstep(0.34, 0.66, g));
    return;
  }
  if (uPattern == 5) { base = starTile(vWorld.xz / uParams.x, uColor, uColor2, uColor3); return; }
  if (uPattern == 6) {
    base = mix(uColor, uColor2, clamp(vExtra * 1.2, 0.0, 1.0));
    base *= 0.9 + 0.22 * fbm(vObj.xz * 7.0 + vObj.y * 5.0);
    return;
  }
  if (uPattern == 7) {
    float t = clamp(vExtra + (fbm(vObj.xz * 4.5 + vObj.y * 3.0) - 0.5) * 1.1, 0.0, 1.0);
    base = mix(uColor, uColor2, t) * (0.94 + 0.12 * noise(vObj.xz * 38.0));
    return;
  }
  if (uPattern == 8) {
    float n = fbm(vObj.xz * 3.4 + 11.0);
    base = mix(uColor, uColor2, smoothstep(0.36, 0.62, n));
    base = mix(base, vec3(0.78, 0.46, 0.16), smoothstep(0.66, 0.8, fbm(vObj.xz * 6.0 + 2.0)) * 0.8);
    return;
  }
  if (uPattern == 9) {
    float w = uParams.x, h = uParams.y;
    vec2 p = vObj.xy;
    float aa = fwidth(p.x) + 0.002;
    base = mix(uColor, uColor2, smoothstep(0.1, 0.9, p.y / h));
    float y0 = h * 0.22;
    float s = p.y - h * 0.12;
    s = min(s, max(abs(p.x) - w * 0.17, p.y - y0));
    s = min(s, max(length((p - vec2(0.0, y0 + h * 0.025)) / vec2(1.0, 1.15)) - w * 0.15, y0 - p.y));
    s = min(s, max(abs(p.x) - w * 0.007, abs(p.y - (y0 + h * 0.16)) - h * 0.04));
    vec2 q = vec2(abs(p.x) - w * 0.27, p.y);
    s = min(s, max(length(q - vec2(0.0, h * 0.17)) - w * 0.08, h * 0.1 - q.y));
    vec2 m = vec2(abs(p.x) - w * 0.43, p.y);
    s = min(s, max(abs(m.x) - w * 0.028, m.y - h * 0.46));
    s = min(s, max(abs(m.x) - w * 0.045, abs(m.y - h * 0.36) - h * 0.008));
    s = min(s, length(m - vec2(0.0, h * 0.48)) - w * 0.045);
    base = mix(base, uColor3, fill(s, aa));
    emissive = 1.0;
    return;
  }
  if (uPattern == 10) {
    vec2 p = vObj.xz;
    float band = step(0.5, fract(p.y * uParams.x));
    base = mix(uColor, uColor2, band * step(abs(p.x), uParams.y - 0.18) * step(abs(p.y), uParams.z - 0.18));
    float edge = max(abs(p.x) - (uParams.y - 0.1), abs(p.y) - (uParams.z - 0.1));
    base = mix(base, uColor3, 1.0 - smoothstep(0.0, 0.015, abs(edge) - 0.03));
    return;
  }
  if (uPattern == 11) {
    float t = (vObj.y - uParams.x) / (uParams.y - uParams.x);
    float swirl = fbm(vec2(atan(vObj.z, vObj.x) * 2.2, vObj.y * 3.6));
    float m = smoothstep(0.34, 0.8, t + (swirl - 0.5) * 0.75);
    base = mix(uColor, uColor2, m);
    return;
  }
  if (uPattern == 12) {
    vec2 p = vObj.xy;
    float row = floor(p.y * 7.0);
    float line = step(0.38, fract(p.y * 7.0)) * step(fract(p.y * 7.0), 0.56);
    float ink = step(0.42, noise(vec2(p.x * 26.0, row * 7.3)));
    float inside = step(abs(p.x), uParams.x) * step(abs(p.y), uParams.y);
    base = mix(uColor, uColor2, line * ink * inside * 0.85);
    return;
  }
  if (uPattern == 13) {
    float R = uParams.x;
    vec2 p = vObj.xz / R;
    float r = length(p), a = atan(p.y, p.x);
    float aa = fwidth(r) + 0.002;
    base = mix(base, uColor2, fill(abs(r - 0.92) - 0.035, aa));
    base = mix(base, uColor3, fill(abs(r - 0.8) - 0.014, aa));
    base = mix(base, uColor2, fill(r - (0.4 + 0.14 * abs(cos(a * 6.0))), aa));
    base = mix(base, uColor, fill(r - (0.28 + 0.08 * abs(cos(a * 6.0))), aa));
    base = mix(base, uColor3, fill(r - 0.2, aa));
    base = mix(base, uColor2, fill(r - 0.07, aa));
    float u = fract(a / (2.0 * PI) * 18.0) - 0.5;
    vec2 q = vec2(u * 2.0 * PI * 0.665 / 18.0, r - 0.665);
    base = mix(base, uColor3, fill(oval(q, vec2(0.045, 0.085)), aa));
    return;
  }
  if (uPattern == 14) { base = starTile(vec2(vWorld.x + vWorld.z, vWorld.y) / uParams.x, uColor, uColor2, uColor3); return; }
  if (uPattern == 15) {
    base = mix(uColor, uColor2, step(0.72, fract(vObj.x * uParams.x + vObj.z * uParams.y)));
    base *= 0.95 + 0.1 * noise(vObj.xz * 40.0 + vObj.y * 31.0);
    return;
  }
  if (uPattern == 16) {
    float r = length(vObj.xy) / uParams.x;
    float a = atan(vObj.y, vObj.x);
    float aa = fwidth(r) + 0.003;
    base = vec3(0.93, 0.47, 0.07);
    base = mix(base, vec3(0.98, 0.88, 0.66), fill(r - 0.86, aa));
    float spoke = abs(fract(a / (2.0 * PI) * 9.0) - 0.5);
    float seg = fill(r - 0.78, aa) * (1.0 - smoothstep(0.43, 0.47, spoke)) * smoothstep(0.06, 0.1, r);
    base = mix(base, vec3(0.96, 0.62, 0.12) * (0.9 + 0.2 * noise(vObj.xy * 60.0)), seg);
    return;
  }
  if (uPattern == 17) {
    float k = step(0.68, noise(vObj.xz * uParams.x + vObj.y * uParams.x * 0.7));
    base = mix(uColor, uColor2, k * 0.75);
    return;
  }
  if (uPattern == 18) {
    float s = fract(vObj.x * uParams.x);
    float groove = 1.0 - smoothstep(0.04, 0.1, min(s, 1.0 - s));
    float g = fbm(vec2(vObj.x * 30.0, vObj.y * 1.8));
    base = mix(uColor, uColor2, smoothstep(0.35, 0.65, g)) * (1.0 - groove * 0.45);
    return;
  }
}

float sampleShadow() {
  vec3 p = vShadow.xyz / vShadow.w * 0.5 + 0.5;
  if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0 || p.z >= 1.0) return 1.0;
  float s = 0.0;
  for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
      s += texture(uShadowMap, vec3(p.xy + vec2(float(x), float(y)) * uShadowTexel * 1.4, p.z - 0.0015));
  return s / 9.0;
}

vec3 studio(vec3 r) {
  vec3 c = mix(uGroundColor, uSkyColor * 1.3, smoothstep(-0.4, 0.7, r.y));
  c += vec3(1.7) * smoothstep(0.88, 0.975, dot(r, normalize(vec3(-0.55, 0.6, 0.58))));
  c += vec3(0.8) * smoothstep(0.93, 0.99, dot(r, normalize(vec3(0.86, 0.2, 0.42))));
  return c;
}

void main() {
  vec3 base = uColor;
  float rough = uRough, emissive = uEmissive, alpha = uAlpha;
  applyPattern(base, rough, emissive);
  vec3 albedo = pow(max(base, vec3(0.0)), vec3(2.2));
  vec3 N = normalize(vNormal);
  vec3 Vd = normalize(uCamPos - vWorld);
  if (uTwoSided && dot(N, Vd) < 0.0) N = -N;

  float sh = mix(1.0, sampleShadow(), uShadowStrength);
  float ndl = dot(N, uSunDir);
  float shin = mix(240.0, 6.0, sqrt(rough));
  float gloss = (1.0 - rough);

  vec3 light = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  light += uSunColor * max(ndl, 0.0) * sh;
  light += uSunColor * 0.18 * (max((ndl + 0.5) / 1.5, 0.0) - max(ndl, 0.0));
  light += uFillColor * max(dot(N, uFillDir), 0.0);

  vec3 H = normalize(uSunDir + Vd);
  vec3 spec = uSunColor * pow(max(dot(N, H), 0.0), shin) * gloss * gloss * 1.4 * sh * step(0.0, ndl);

  for (int i = 0; i < 4; i++) {
    vec3 L = uPointPos[i] - vWorld;
    float d2 = dot(L, L);
    L *= inversesqrt(d2 + 1e-4);
    vec3 c = uPointColor[i] / (1.0 + d2 * 0.85);
    light += c * max(dot(N, L), 0.0);
    spec += c * pow(max(dot(N, normalize(L + Vd)), 0.0), shin) * gloss * 0.6;
  }

  float NdV = clamp(dot(N, Vd), 0.0, 1.0);
  float fres = pow(1.0 - NdV, 4.0);
  vec3 R = reflect(-Vd, N);
  vec3 tint = mix(vec3(1.0), albedo * 1.7, uMetal);

  vec3 col = albedo * light * (1.0 - 0.7 * uMetal);
  col += studio(R) * mix(0.02 + 0.32 * fres, 0.7, uMetal) * gloss * gloss * tint;
  col += spec * tint;

  if (emissive > 0.0) col = mix(col, albedo * max(emissive, 1.0), min(emissive, 1.0));

  if (uGlass) {
    float edge = pow(1.0 - NdV, 2.2);
    col = albedo * 0.26 + studio(R) * (0.05 + 0.65 * edge) + spec;
    alpha = clamp(uAlpha + edge * 0.4 + dot(spec, vec3(0.25)), 0.0, 0.93);
  }

  col = mix(col, 0.8 + 0.2 * (1.0 - exp(-(col - 0.8) / 0.2)), step(0.8, col));
  outColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0 / 2.2)), alpha);
}
`;

  const CATCH_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vObj;
in float vExtra;
in vec4 vShadow;
out vec4 outColor;
uniform sampler2DShadow uShadowMap;
uniform float uShadowTexel;
uniform vec3 uTint;
uniform float uStrength;
uniform float uRadius;
uniform float uBlob;
void main() {
  vec3 p = vShadow.xyz / vShadow.w * 0.5 + 0.5;
  float lit = 1.0;
  if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0 && p.z < 1.0) {
    lit = 0.0;
    for (int x = -2; x <= 2; x++)
      for (int y = -2; y <= 2; y++)
        lit += texture(uShadowMap, vec3(p.xy + vec2(float(x), float(y)) * uShadowTexel * 2.2, p.z - 0.001));
    lit /= 25.0;
  }
  float d = length(vWorld.xz) / uRadius;
  float fall = 1.0 - smoothstep(0.45, 1.0, d);
  float near = 1.0 - smoothstep(0.0, uBlob, length(vWorld.xz));
  float a = clamp((1.0 - lit) * uStrength + near * 0.2, 0.0, 0.85) * fall;
  outColor = vec4(uTint, a);
}
`;

  const PUFF_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uSize;
out vec2 vUv;
void main() {
  vUv = aCorner;
  vec3 p = uCenter + uRight * aCorner.x * uSize.x + uUp * aCorner.y * uSize.y;
  gl_Position = uViewProj * vec4(p, 1.0);
}
`;
  const PUFF_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uOpacity;
uniform float uSeed;
uniform float uTime;
uniform vec3 uTint;
${NOISE}
void main() {
  vec2 p = vUv;
  float n = fbm(vec2(p.x * 1.6 + uSeed, p.y * 1.8 - uTime * 0.45));
  float x = p.x + (n - 0.47) * 1.5;
  float body = (1.0 - smoothstep(0.0, 0.62, abs(x))) * (1.0 - smoothstep(0.35, 1.0, abs(p.y)));
  float wisp = smoothstep(0.28, 0.72, fbm(vec2(p.x * 3.2 + uSeed * 3.0, p.y * 2.6 - uTime * 0.8)));
  outColor = vec4(uTint, body * wisp * uOpacity);
}
`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      throw new Error('Shader failed: ' + log);
    }
    return s;
  }

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link failed: ' + gl.getProgramInfoLog(p));
    const cache = new Map();
    return {
      p,
      u(name) {
        if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
        return cache.get(name);
      },
    };
  }

  /* ---------- scene objects ---------- */

  const asColor = (c) => (typeof c === 'string' ? SJ.color(c) : c);

  SJ.mat = function (o = {}) {
    const m = Object.assign(
      { color: '#ffffff', color2: '#000000', color3: '#000000', rough: 0.55, metal: 0, emissive: 0, alpha: 1, pattern: 0, params: [0, 0, 0, 0], twoSided: false, glass: false, order: 0 },
      o
    );
    m.color = asColor(m.color);
    m.color2 = asColor(m.color2);
    m.color3 = asColor(m.color3);
    m.transparent = m.glass || m.alpha < 1;
    return m;
  };

  class Node {
    constructor(o = {}) {
      this.geo = o.geo || null;
      this.mat = o.mat || null;
      this.pos = o.pos ? o.pos.slice() : [0, 0, 0];
      this.rot = o.rot ? o.rot.slice() : [0, 0, 0];
      const s = o.scale === undefined ? 1 : o.scale;
      this.scale = Array.isArray(s) ? s.slice() : [s, s, s];
      this.visible = o.visible !== false;
      this.cast = o.cast !== false;
      this.matrix = null; /* fixed placement, used by baked groups */
      this.children = [];
      this.local = M4.create();
      this.world = M4.create();
      if (o.children) o.children.forEach((c) => this.add(c));
    }
    add(...nodes) {
      for (const n of nodes) if (n) this.children.push(n);
      return this;
    }
    setScale(s) {
      this.scale[0] = this.scale[1] = this.scale[2] = s;
      return this;
    }
  }
  SJ.node = (o) => new Node(o);
  SJ.part = (geo, mat, o = {}) => new Node(Object.assign({ geo, mat }, o));

  /* patterns painted in the shape's own coordinates cannot be merged */
  const OWN_SPACE = new Set([1, 2, 3, 9, 10, 12, 13, 16]);

  /* Flatten a still group into one mesh per material (fewer draw calls) */
  SJ.bake = function (root) {
    const buckets = new Map();
    const loose = [];
    const identity = M4.create();
    (function walk(node, parent) {
      if (!node.visible) return;
      M4.compose(node.local, node.pos, node.rot, node.scale);
      const world = M4.multiply(M4.create(), parent, node.local);
      if (node.geo && node.mat && OWN_SPACE.has(node.mat.pattern)) {
        const keep = SJ.part(node.geo, node.mat, { cast: node.cast });
        keep.matrix = world;
        loose.push(keep);
      } else if (node.geo && node.mat) {
        const key = node.mat;
        if (!buckets.has(key)) buckets.set(key, { cast: node.cast, items: [] });
        buckets.get(key).items.push({ geo: node.geo, m: world });
      }
      node.children.forEach((c) => walk(c, world));
    })(root, identity);
    const out = SJ.node();
    for (const [mat, b] of buckets) {
      /* keep each buffer small enough to stay fast */
      out.add(SJ.part(SJ.geo.merge(b.items), mat, { cast: b.cast }));
    }
    out.add(...loose);
    return out;
  };

  class Camera {
    constructor(o = {}) {
      this.fov = o.fov || 0.5;
      this.target = (o.target || [0, 0, 0]).slice();
      this.yaw = o.yaw || 0;
      this.pitch = o.pitch === undefined ? 0.3 : o.pitch;
      this.radius = o.radius || 2;
      this.width = o.width || this.radius;
      this.goal = { target: this.target.slice(), yaw: this.yaw, pitch: this.pitch, radius: this.radius, width: this.width };
      this.view = M4.create();
      this.proj = M4.create();
      this.viewProj = M4.create();
      this.eye = [0, 0, 5];
    }
    set(goal, snap) {
      if (goal.target) this.goal.target = goal.target.slice();
      for (const k of ['yaw', 'pitch', 'radius']) if (goal[k] !== undefined) this.goal[k] = goal[k];
      if (goal.radius !== undefined) this.goal.width = goal.width !== undefined ? goal.width : goal.radius;
      if (snap) {
        this.target = this.goal.target.slice();
        for (const k of ['yaw', 'pitch', 'radius', 'width']) this[k] = this.goal[k];
      }
    }
    update(dt, rate = 5) {
      for (let i = 0; i < 3; i++) this.target[i] = SJ.damp(this.target[i], this.goal.target[i], rate, dt);
      for (const k of ['yaw', 'pitch', 'radius', 'width']) this[k] = SJ.damp(this[k], this.goal[k], rate, dt);
    }
    /* radius = half height and width = half width that must stay inside the frame */
    build(aspect, extraYaw = 0, extraPitch = 0) {
      const tv = Math.tan(this.fov / 2);
      const dist = Math.max(this.radius / tv, this.width / (tv * aspect));
      const pitch = SJ.clamp(this.pitch + extraPitch, -0.1, 1.5);
      const yaw = this.yaw + extraYaw;
      this.eye = [
        this.target[0] + dist * Math.cos(pitch) * Math.sin(yaw),
        this.target[1] + dist * Math.sin(pitch),
        this.target[2] + dist * Math.cos(pitch) * Math.cos(yaw),
      ];
      M4.lookAt(this.view, this.eye, this.target, [0, 1, 0]);
      M4.perspective(this.proj, this.fov, aspect, Math.max(0.1, dist - 12), dist + 30);
      M4.multiply(this.viewProj, this.proj, this.view);
    }
  }
  SJ.Camera = Camera;

  /* ---------- renderer ---------- */

  class Renderer {
    constructor(canvas, opts = {}) {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('This browser does not support WebGL2');
      this.gl = gl;
      this.canvas = canvas;
      this.shadowSize = opts.shadowSize || 2048;
      this.generation = 0;
      this.lost = false;
      this._init();
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this._init();
        this.lost = false;
      });
    }

    _init() {
      const gl = this.gl;
      this.generation++;
      this.depth = program(gl, DEPTH_VS, DEPTH_FS);
      this.lit = program(gl, LIT_VS, LIT_FS);
      this.catcher = program(gl, LIT_VS, CATCH_FS);
      this.puff = program(gl, PUFF_VS, PUFF_FS);

      const size = this.shadowSize;
      this.shadowTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.shadowFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      this.quad = gl.createVertexArray();
      gl.bindVertexArray(this.quad);
      const qb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, qb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      this.ground = SJ.geo.disc(1, 64);
      this.lightView = M4.create();
      this.lightProj = M4.create();
      this.lightVP = M4.create();
      this.normalMat = new Float32Array(9);
      this.pointPos = new Float32Array(12);
      this.pointColor = new Float32Array(12);
      this.groundModel = M4.create();
    }

    _mesh(geo) {
      if (geo._gpu && geo._gpu.generation === this.generation && geo._gpu.owner === this) return geo._gpu;
      const gl = this.gl;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const attr = (loc, data, size) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      };
      attr(0, geo.positions, 3);
      attr(1, geo.normals, 3);
      attr(2, geo.extra, 1);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      geo._gpu = {
        vao,
        count: geo.indices.length,
        type: geo.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
        generation: this.generation,
        owner: this,
      };
      return geo._gpu;
    }

    _draw(geo) {
      const gl = this.gl;
      const m = this._mesh(geo);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
    }

    _collect(node, parent, list) {
      if (!node.visible) return;
      const s = node.scale;
      if (Math.abs(s[0]) < 1e-4 || Math.abs(s[1]) < 1e-4 || Math.abs(s[2]) < 1e-4) return;
      if (!node.matrix) M4.compose(node.local, node.pos, node.rot, s);
      M4.multiply(node.world, parent, node.matrix || node.local);
      if (node.geo && node.mat) list.push(node);
      for (const c of node.children) this._collect(c, node.world, list);
    }

    _material(m) {
      const gl = this.gl, P = this.lit;
      gl.uniform3fv(P.u('uColor'), m.color);
      gl.uniform3fv(P.u('uColor2'), m.color2);
      gl.uniform3fv(P.u('uColor3'), m.color3);
      gl.uniform1f(P.u('uRough'), m.rough);
      gl.uniform1f(P.u('uMetal'), m.metal);
      gl.uniform1f(P.u('uEmissive'), m.emissive);
      gl.uniform1f(P.u('uAlpha'), m.alpha);
      gl.uniform1i(P.u('uPattern'), m.pattern);
      gl.uniform4fv(P.u('uParams'), m.params);
      gl.uniform1i(P.u('uTwoSided'), m.twoSided ? 1 : 0);
      gl.uniform1i(P.u('uGlass'), m.glass ? 1 : 0);
    }

    _object(prog, node) {
      const gl = this.gl;
      gl.uniformMatrix4fv(prog.u('uModel'), false, node.world);
      gl.uniformMatrix3fv(prog.u('uNormalMat'), false, M4.normalMatrix(this.normalMat, node.world));
      this._draw(node.geo);
    }

    render(scene, camera, time) {
      if (this.lost) return;
      const gl = this.gl;
      const list = [];
      this._collect(scene.root, M4.create(), list);
      const opaque = [], clear = [];
      for (const n of list) (n.mat.transparent ? clear : opaque).push(n);

      const L = V.normalize(scene.light.sunDir);
      const sc = scene.shadow.center, sr = scene.shadow.radius;
      const eye = [sc[0] + L[0] * sr * 2.5, sc[1] + L[1] * sr * 2.5, sc[2] + L[2] * sr * 2.5];
      M4.lookAt(this.lightView, eye, sc, Math.abs(L[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0]);
      M4.ortho(this.lightProj, -sr, sr, -sr, sr, 0.1, sr * 5);
      M4.multiply(this.lightVP, this.lightProj, this.lightView);

      /* shadow pass */
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 4);
      gl.useProgram(this.depth.p);
      gl.uniformMatrix4fv(this.depth.u('uLightVP'), false, this.lightVP);
      for (const n of opaque) {
        if (!n.cast) continue;
        gl.uniformMatrix4fv(this.depth.u('uModel'), false, n.world);
        this._draw(n.geo);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);

      /* colour pass */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const P = this.lit, light = scene.light;
      gl.useProgram(P.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.uniform1i(P.u('uShadowMap'), 0);
      gl.uniform1f(P.u('uShadowTexel'), 1 / this.shadowSize);
      gl.uniform1f(P.u('uShadowStrength'), light.shadow);
      gl.uniform1f(P.u('uNormalBias'), (sr / this.shadowSize) * 2.5);
      gl.uniformMatrix4fv(P.u('uViewProj'), false, camera.viewProj);
      gl.uniformMatrix4fv(P.u('uLightVP'), false, this.lightVP);
      gl.uniform3fv(P.u('uCamPos'), camera.eye);
      gl.uniform3fv(P.u('uSunDir'), L);
      gl.uniform3fv(P.u('uSunColor'), light.sun);
      gl.uniform3fv(P.u('uSkyColor'), light.sky);
      gl.uniform3fv(P.u('uGroundColor'), light.ground);
      gl.uniform3fv(P.u('uFillDir'), V.normalize(light.fillDir));
      gl.uniform3fv(P.u('uFillColor'), light.fill);
      this.pointPos.fill(0);
      this.pointColor.fill(0);
      (light.points || []).slice(0, 4).forEach((pt, i) => {
        this.pointPos.set(pt.pos, i * 3);
        this.pointColor.set(pt.color, i * 3);
      });
      gl.uniform3fv(P.u('uPointPos[0]'), this.pointPos);
      gl.uniform3fv(P.u('uPointColor[0]'), this.pointColor);

      for (const n of opaque) {
        this._material(n.mat);
        this._object(P, n);
      }

      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      if (scene.catcher) {
        const c = scene.catcher, C = this.catcher;
        gl.useProgram(C.p);
        gl.depthMask(false);
        M4.compose(this.groundModel, [0, c.y, 0], [0, 0, 0], [c.radius, 1, c.radius]);
        gl.uniformMatrix4fv(C.u('uModel'), false, this.groundModel);
        gl.uniformMatrix3fv(C.u('uNormalMat'), false, M4.normalMatrix(this.normalMat, this.groundModel));
        gl.uniformMatrix4fv(C.u('uViewProj'), false, camera.viewProj);
        gl.uniformMatrix4fv(C.u('uLightVP'), false, this.lightVP);
        gl.uniform1f(C.u('uNormalBias'), 0);
        gl.uniform1i(C.u('uShadowMap'), 0);
        gl.uniform1f(C.u('uShadowTexel'), 1 / this.shadowSize);
        gl.uniform3fv(C.u('uTint'), c.tint);
        gl.uniform1f(C.u('uStrength'), c.strength);
        gl.uniform1f(C.u('uRadius'), c.radius);
        gl.uniform1f(C.u('uBlob'), c.blob);
        this._draw(this.ground);
        gl.useProgram(P.p);
      }

      if (clear.length) {
        const dist = (n) => Math.hypot(n.world[12] - camera.eye[0], n.world[13] - camera.eye[1], n.world[14] - camera.eye[2]);
        clear.sort((a, b) => a.mat.order - b.mat.order || dist(b) - dist(a));
        gl.depthMask(false);
        for (const n of clear) {
          this._material(n.mat);
          this._object(P, n);
        }
      }

      if (scene.puffs && scene.puffs.length) {
        const F = this.puff;
        gl.useProgram(F.p);
        gl.depthMask(false);
        gl.uniformMatrix4fv(F.u('uViewProj'), false, camera.viewProj);
        gl.uniform3f(F.u('uRight'), camera.view[0], camera.view[4], camera.view[8]);
        gl.uniform3f(F.u('uUp'), camera.view[1], camera.view[5], camera.view[9]);
        gl.uniform1f(F.u('uTime'), time);
        gl.bindVertexArray(this.quad);
        for (const s of scene.puffs) {
          if (s.opacity <= 0.003) continue;
          gl.uniform3fv(F.u('uCenter'), s.pos);
          gl.uniform2f(F.u('uSize'), s.size[0], s.size[1]);
          gl.uniform1f(F.u('uOpacity'), s.opacity);
          gl.uniform1f(F.u('uSeed'), s.seed);
          gl.uniform3fv(F.u('uTint'), s.tint || [1, 0.99, 0.97]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    }
  }
  SJ.Renderer = Renderer;
})();
