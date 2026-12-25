/**
 * The fragment shader behind Background Studio (backdrop.ts): a gradient
 * worked out per pixel, then the passes laid over it in order — pixelate,
 * optics, halftone or ASCII, dither, grain.
 *
 * Every size here is in `unit`s, a thousandth of the shorter side, so the
 * small preview and the full-size file show the same picture: a halftone
 * dot is the same share of the frame at 300 pixels and at 3000.
 */

export const BACKDROP_COLORS = 8;

export const VERTEX_SOURCE =
  "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

export const FRAGMENT_SOURCE = `
precision highp float;
uniform vec2 uRes;
uniform vec3 uLab[8];
uniform vec2 uPts[12];
uniform float uReach[12];
uniform vec3 uMesh[12];
uniform float uMeshCount;
uniform float uCount;
uniform float uShape;
uniform float uAngle;
uniform float uWarp;
uniform float uFlow;
uniform float uScale;
uniform float uDetail;
uniform float uContrast;
uniform float uPhase;
uniform vec4 uSeed;
uniform float uBlur;
uniform float uAberr;
uniform float uPix;
uniform float uTone;
uniform float uToneSize;
uniform float uToneAngle;
uniform float uAscii;
uniform float uAsciiSize;
uniform vec3 uGround;
uniform float uDither;
uniform float uLevels;
uniform float uDitherSize;
uniform float uGrain;
uniform float uGrainSize;
uniform float uBlend;
const float TAU = 6.28318530718;

float unit(){ return min(uRes.x, uRes.y) / 1000.; }

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p){
  float a = .5, s = 0., n = 0.;
  for (int i = 0; i < 6; i++) {
    if (float(i) >= uDetail) break;
    s += a * noise(p); n += a;
    p = p * 2.03 + vec2(17.3, 9.1); a *= .5;
  }
  return s / max(n, .001);
}

vec2 turn(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }

vec3 ramp(float t){
  float n = max(uCount - 1., 1.);
  float x = clamp(t, 0., 1.) * n;
  float i = min(floor(x), n - 1.);
  float f = smoothstep(0., 1., x - i);
  vec3 a = uLab[0];
  vec3 b = uLab[0];
  for (int k = 0; k < 8; k++) {
    if (float(k) == i) a = uLab[k];
    if (float(k) == i + 1.) b = uLab[k];
  }
  return mix(a, b, f);
}

float shaped(float t){ return clamp((t - .5) * uContrast + .5, 0., 1.); }

// The color, in OKLab, at a point of the piece (centred, short side 1).
vec3 field(vec2 p){
  vec2 q = turn(p, uAngle) * uScale;
  vec2 s = (uSeed.xy - .5) * 20.;
  float ph = TAU * uPhase;
  // Warp: the plane pushed about by noise; flow: twisted round the middle.
  q += uWarp * .9 * (vec2(fbm(q * 1.6 + s + .4 * vec2(cos(ph), sin(ph))),
                          fbm(q * 1.6 + s + vec2(5.2, 1.3) - .4 * vec2(sin(ph), cos(ph)))) - .5);
  q = turn(q, uFlow * 3. * exp(-length(q) * 1.5) + uFlow * ph * .25);
  if (uShape < .5) return ramp(shaped(.5 + q.x));
  if (uShape < 1.5) return ramp(shaped(length(q) * 1.4));
  // Conic, mirrored: round from the first color to the last and back, so
  // there is no seam where the turn ends.
  if (uShape < 2.5) return ramp(shaped(abs(fract(atan(q.y, q.x) / TAU + uSeed.z) * 2. - 1.)));
  if (uShape < 3.5) {
    // Mesh: each point's color pulled from where it sits on the picture
    // (0 to 1 from the top left), blended by nearness over its reach.
    vec2 aspect = uRes / min(uRes.x, uRes.y);
    vec3 sum = vec3(0.); float w = 0.;
    for (int k = 0; k < 12; k++) {
      if (float(k) >= uMeshCount) break;
      vec2 at = turn((uPts[k] - .5) * vec2(1., -1.) * aspect, uAngle) * uScale;
      float d = length(q - at) / max(uReach[k], .05);
      float k2 = pow(1. / max(d, .02), 1.5 + uContrast * 1.5);
      sum += uMesh[k] * k2; w += k2;
    }
    return sum / max(w, 1e-4);
  }
  if (uShape < 4.5) return ramp(shaped(smoothstep(.25, .75, fbm(q * 2.2 + s + 3.1))));
  vec2 c = vec2(.28, .0) + (uSeed.zw - .5) * .2;
  float a = length(q - c), b = length(q + c);
  return ramp(shaped(a / (a + b)));
}

vec3 toSrgb(vec3 c){
  float l = c.x + .3963377774 * c.y + .2158037573 * c.z;
  float m = c.x - .1055613458 * c.y - .0638541728 * c.z;
  float s = c.x - .0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.7076147010 * s), 0., 1.);
  return mix(lin * 12.92, 1.055 * pow(lin, vec3(1. / 2.4)) - .055, step(.0031308, lin));
}

vec2 toPiece(vec2 px){ return (px - .5 * uRes) / min(uRes.x, uRes.y); }

// Optics: softness as a blur round the point, aberration as the red and blue
// read a little out from it, away from the middle.
vec3 colorAt(vec2 px){
  vec2 p = toPiece(px);
  vec3 c = toSrgb(field(p));
  if (uBlur > 0.) {
    float r = uBlur * .06;
    for (int k = 0; k < 8; k++) {
      float a = float(k) * TAU / 8. + uSeed.x;
      c += toSrgb(field(p + r * vec2(cos(a), sin(a))));
    }
    c /= 9.;
  }
  if (uAberr > 0.) {
    vec2 o = normalize(p + 1e-4) * uAberr * .06;
    c.r = toSrgb(field(p + o)).r;
    c.b = toSrgb(field(p - o)).b;
  }
  return c;
}

float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }

// Halftone: a dot per cell of a turned grid, as big as the cell is bright,
// or every dot one size in Uniform mode.
vec3 halftone(vec2 px){
  float s = max(2., uToneSize * unit());
  vec2 g = turn(px, -uToneAngle);
  vec2 cell = floor(g / s);
  vec2 mid = (cell + .5) * s;
  vec3 c = colorAt(turn(mid, uToneAngle));
  float r = uTone < 1.5 ? .5 * s * 1.2 * sqrt(luma(c)) : .38 * s;
  float d = length(g - mid);
  return mix(c, uGround, smoothstep(r - .75, r + .75, d));
}

// ASCII: a glyph per cell, denser as the cell is brighter. Glyphs are 4 by 5
// bitmaps packed into one number each, read a bit at a time.
float glyph(float i){
  if (i < .5) return 0.;
  if (i < 1.5) return 131072.;
  if (i < 2.5) return 8224.;
  if (i < 3.5) return 3840.;
  if (i < 4.5) return 61680.;
  if (i < 5.5) return 12064.;
  if (i < 6.5) return 21072.;
  if (i < 7.5) return 456438.;
  if (i < 8.5) return 458742.;
  return 1048575.;
}
vec3 ascii(vec2 px){
  float s = max(4., uAsciiSize * unit());
  vec2 cell = floor(px / s);
  vec3 c = colorAt((cell + .5) * s);
  vec2 uv = (px - cell * s) / s;
  float col = floor(uv.x * 5.);
  float row = 4. - floor(uv.y * 6.);
  if (col > 3. || row < 0. || row > 4.) return uGround;
  float bits = glyph(floor(luma(c) * 9.99));
  float on = mod(floor(bits / pow(2., row * 4. + col)), 2.);
  return mix(uGround, c, on);
}

float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
// The 8 by 8 Bayer matrix, from the 2 by 2 one at three scales.
float threshold(vec2 px){
  vec2 c = floor(px / max(1., uDitherSize * unit()));
  if (uDither < 1.5) {
    vec2 h = .5 * c;
    return bayer2(.25 * c) * .0625 + bayer2(h) * .25 + bayer2(c);
  }
  if (uDither < 2.5) return hash(c + uSeed.xy * 97.);
  return fract(52.9829189 * fract(dot(c, vec2(.06711056, .00583715))));
}

vec3 grained(vec3 c, vec2 px){
  float g = hash(floor(px / max(1., uGrainSize * unit())) + uSeed.zw * 131.);
  vec3 n = vec3(g);
  vec3 b;
  if (uBlend < .5) b = c + (g - .5) * .5;
  else if (uBlend < 1.5) b = mix(2. * c * n, 1. - 2. * (1. - c) * (1. - n), step(.5, c));
  else if (uBlend < 2.5) b = mix(c - (1. - 2. * n) * c * (1. - c), c + (2. * n - 1.) * (sqrt(c) - c), step(.5, n));
  else if (uBlend < 3.5) b = c * n;
  else if (uBlend < 4.5) b = 1. - (1. - c) * (1. - n);
  else if (uBlend < 5.5) b = abs(c - n);
  else b = c + n - 2. * c * n;
  return mix(c, clamp(b, 0., 1.), uGrain);
}

void main(){
  vec2 px = gl_FragCoord.xy;
  if (uPix > 0.) {
    float s = max(2., uPix * unit());
    px = (floor(px / s) + .5) * s;
  }
  vec3 c;
  if (uTone > .5) c = halftone(px);
  else if (uAscii > .5) c = ascii(px);
  else c = colorAt(px);
  if (uDither > .5) {
    float n = max(uLevels - 1., 1.);
    c = floor(c * n + threshold(gl_FragCoord.xy)) / n;
  }
  if (uGrain > 0.) c = grained(c, gl_FragCoord.xy);
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

export const UNIFORMS = [
  "uRes",
  "uLab",
  "uPts",
  "uReach",
  "uMesh",
  "uMeshCount",
  "uCount",
  "uShape",
  "uAngle",
  "uWarp",
  "uFlow",
  "uScale",
  "uDetail",
  "uContrast",
  "uPhase",
  "uSeed",
  "uBlur",
  "uAberr",
  "uPix",
  "uTone",
  "uToneSize",
  "uToneAngle",
  "uAscii",
  "uAsciiSize",
  "uGround",
  "uDither",
  "uLevels",
  "uDitherSize",
  "uGrain",
  "uGrainSize",
  "uBlend",
] as const;
export type Uniform = (typeof UNIFORMS)[number];
