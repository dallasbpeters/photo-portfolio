import {
  BACKDROP_COLORS,
  FRAGMENT_SOURCE,
  UNIFORMS,
  type Uniform,
  VERTEX_SOURCE,
} from "./backdropShader";
import { glKeeper } from "./glKeeper";
import { MAX_MESH_POINTS } from "./meshPoints";

/**
 * Runs Background Studio's shader (backdropShader.ts) and hands the picture
 * back. WebGL rather than WebGPU, and one canvas shared by every preview and
 * export, for the reasons liquidGl.ts gives: the picture has to be read back,
 * and browsers drop the oldest of too many contexts without a word.
 */

/** The longest side drawn in one go, whatever the GPU would allow. */
const LONGEST = 4096;

/** Everything the shader is told, worked out by the caller (backdrop.ts). */
export interface BackdropFrame {
  aberration: number;
  angle: number;
  ascii: { on: boolean; size: number };
  blur: number;
  /** The colors as OKLab triples. */
  colors: [number, number, number][];
  contrast: number;
  detail: number;
  dither: { levels: number; mode: number; size: number };
  flow: number;
  grain: { amount: number; blend: number; size: number };
  /** What halftone dots and glyphs sit on, as 0–1 sRGB. */
  ground: [number, number, number];
  halftone: { angle: number; mode: number; size: number };
  /**
   * The mesh shape's points (meshPoints.ts): where each sits, 0 to 1 from
   * the picture's top left, how far it reaches, and its color in OKLab.
   */
  mesh: {
    colors: [number, number, number][];
    points: [number, number][];
    reach: number[];
  };
  phase: number;
  pixelate: number;
  scale: number;
  seed: [number, number, number, number];
  shape: number;
  warp: number;
}

interface Prepared {
  at: Record<Uniform, WebGLUniformLocation | null>;
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  limit: number;
}

const compile = (
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

const link = (gl: WebGLRenderingContext): WebGLProgram | null => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
  const program = gl.createProgram();
  if (!(vertex && fragment && program)) {
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

const prepare = (): Prepared | null => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  const program = gl ? link(gl) : null;
  if (!(gl && program)) {
    return null;
  }
  // biome-ignore lint/correctness/useHookAtTopLevel: gl.useProgram is a GL call
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | null;
  return {
    at: Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])
    ) as Record<Uniform, WebGLUniformLocation | null>,
    canvas,
    gl,
    limit: Math.min(
      LONGEST,
      Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 2048,
      dims?.[0] ?? 2048,
      dims?.[1] ?? 2048
    ),
  };
};

/** Made once, and again (sparingly) if the browser takes it back. */
const ready = glKeeper(prepare);

/** The longest side the picture can be drawn at here, or 0 without WebGL. */
export const backdropLimit = (): number => ready()?.limit ?? 0;

/** `rows` as one flat list of `width` numbers each, the last row repeated. */
const padded = (rows: number[][], width: number): Float32Array => {
  const out = new Float32Array(BACKDROP_COLORS * width);
  for (let i = 0; i < BACKDROP_COLORS; i += 1) {
    const row = rows[Math.min(i, rows.length - 1)] ?? [];
    for (let k = 0; k < width; k += 1) {
      out[i * width + k] = row[k] ?? 0;
    }
  }
  return out;
};

/** The mesh's rows, flat and padded to the shader's twelve. */
const meshPadded = (rows: number[][], width: number): Float32Array => {
  const out = new Float32Array(MAX_MESH_POINTS * width);
  for (const [i, row] of rows.slice(0, MAX_MESH_POINTS).entries()) {
    out.set(row.slice(0, width), i * width);
  }
  return out;
};

const setAll = (
  gl: WebGLRenderingContext,
  at: Prepared["at"],
  f: BackdropFrame
) => {
  const one = (u: Uniform, v: number) => gl.uniform1f(at[u], v);
  gl.uniform3fv(at.uLab, padded(f.colors, 3));
  gl.uniform2fv(at.uPts, meshPadded(f.mesh.points, 2));
  gl.uniform1fv(
    at.uReach,
    meshPadded(
      f.mesh.reach.map((r) => [r]),
      1
    )
  );
  gl.uniform3fv(at.uMesh, meshPadded(f.mesh.colors, 3));
  one("uMeshCount", Math.min(MAX_MESH_POINTS, f.mesh.points.length));
  gl.uniform4fv(at.uSeed, f.seed);
  gl.uniform3fv(at.uGround, f.ground);
  one("uCount", Math.min(BACKDROP_COLORS, f.colors.length));
  one("uShape", f.shape);
  one("uAngle", f.angle);
  one("uWarp", f.warp);
  one("uFlow", f.flow);
  one("uScale", f.scale);
  one("uDetail", f.detail);
  one("uContrast", f.contrast);
  one("uPhase", f.phase);
  one("uBlur", f.blur);
  one("uAberr", f.aberration);
  one("uPix", f.pixelate);
  one("uTone", f.halftone.mode);
  one("uToneSize", f.halftone.size);
  one("uToneAngle", f.halftone.angle);
  one("uAscii", f.ascii.on ? 1 : 0);
  one("uAsciiSize", f.ascii.size);
  one("uDither", f.dither.mode);
  one("uLevels", f.dither.levels);
  one("uDitherSize", f.dither.size);
  one("uGrain", f.grain.amount);
  one("uGrainSize", f.grain.size);
  one("uBlend", f.grain.blend);
};

/**
 * Draws the picture at `width` by `height` pixels into the shared canvas and
 * hands it back, or null without WebGL. Copy it out straight away: the next
 * call draws over it.
 */
export const paintBackdrop = (
  frame: BackdropFrame,
  width: number,
  height: number
): HTMLCanvasElement | null => {
  const made = ready();
  if (!made || frame.colors.length === 0) {
    return null;
  }
  const { at, canvas, gl } = made;
  const w = Math.max(1, Math.min(made.limit, Math.round(width)));
  const h = Math.max(1, Math.min(made.limit, Math.round(height)));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.uniform2f(at.uRes, w, h);
  setAll(gl, at, frame);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  return gl.isContextLost() ? null : canvas;
};
