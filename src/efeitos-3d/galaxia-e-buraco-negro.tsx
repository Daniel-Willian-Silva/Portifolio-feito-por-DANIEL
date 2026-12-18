import { useEffect, useRef } from "react";

export type ThemeName = "black" | "white";

// ============================================================================
//  EFEITOS 3D (efeitos-3d/galaxia-e-buraco-negro.tsx) — WebGL puro, leve, sem biblioteca 3D pesada
//  - GalaxyBackground: galáxia espiral nítida (sem blur), tela cheia, girando
//    em loop perfeito, adaptada a celular (vertical) e computador (horizontal).
//  - BlackHole: buraco negro/branco 3D de verdade, com profundidade: esfera
//    que tapa o disco atrás e é atravessada pelo disco na frente, anel de luz,
//    partículas de cromo e jatos nos polos. Arrastável (mouse/dedo, com
//    inércia) e reage à rolagem da página.
//    Tema preto = buraco negro | tema branco = buraco branco (só o núcleo
//    continua branco; disco, partículas, anel, jatos e a galáxia de fundo
//    ficam pretos, sem laranja/cobre, para o buraco aparecer bem no fundo
//    claro).
// ============================================================================

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("shader");
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) ?? "shader compile");
  }
  return sh;
}

function program(gl: WebGLRenderingContext, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram();
  if (!p) throw new Error("program");
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) ?? "link");
  }
  return p;
}

function buffer(gl: WebGLRenderingContext, data: Float32Array): WebGLBuffer {
  const b = gl.createBuffer();
  if (!b) throw new Error("buffer");
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return b;
}

function attrib(
  gl: WebGLRenderingContext,
  prog: WebGLProgram,
  buf: WebGLBuffer,
  name: string,
  size: number,
  stride = 0,
  offset = 0,
) {
  const loc = gl.getAttribLocation(prog, name);
  if (loc < 0) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
}

function fitCanvas(canvas: HTMLCanvasElement): { w: number; h: number } {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(2, Math.round(rect.width * dpr));
  const h = Math.max(2, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w, h };
}

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ================= GALÁXIA DE FUNDO (girando em loop) =================

const GALAXY_VS = `
attribute vec4 aData; // radius, angle, size, seed
uniform float uTime;
uniform float uAspect;
uniform float uMode; // 0 black, 1 white
uniform float uNebula;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float radius = aData.x;
  float speed = 0.05 / (0.25 + radius);
  float ang = aData.y + uTime * speed;
  // Cover without distorting the spiral: portrait sees it more face-on,
  // landscape more tilted; uniform scale fills both orientations edge to edge.
  float flatten = mix(0.92, 0.55, smoothstep(0.55, 1.5, uAspect));
  vec2 pos = vec2(cos(ang), sin(ang) * flatten) * radius;
  pos *= mix(1.32, 1.42, smoothstep(0.55, 1.5, uAspect));
  gl_Position = vec4(pos, 0.0, 1.0);
  float twinkle = 0.75 + 0.25 * sin(uTime * (1.0 + aData.w * 2.0) + aData.w * 40.0);
  gl_PointSize = aData.z * twinkle * (1.7 - radius * 0.55) * (1.0 + uNebula * 8.0);
  vec3 core = vec3(0.96, 0.82, 0.60);
  vec3 gold = vec3(0.84, 0.58, 0.32);
  vec3 copper = vec3(0.72, 0.42, 0.22);
  vec3 col = mix(core, gold, smoothstep(0.0, 0.55, radius));
  col = mix(col, copper, smoothstep(0.5, 1.25, radius));
  if (aData.w > 0.93) col = vec3(0.92, 0.90, 0.86); // chrome-white stars
  float alpha = (1.0 - smoothstep(0.85, 1.45, radius)) * 0.72 + 0.08;
  if (uMode > 0.5) {
    // Tema branco: galáxia PRETA sobre o fundo claro (pedido do Daniel —
    // o laranja/cobre quase não aparecia nesse modo). Sem nenhum ponto
    // laranja/cobre: do preto do centro ao preto um pouco mais suave nas
    // bordas, com alfa mais forte para a espiral aparecer de verdade.
    col = mix(vec3(0.02, 0.02, 0.02), vec3(0.16, 0.16, 0.16), smoothstep(0.1, 1.1, radius));
    alpha *= 0.85;
  }
  vColor = col;
  vAlpha = alpha * twinkle * mix(1.0, 0.006, uNebula);
}`;

const STAR_VS = `
attribute vec4 aData; // x, y, size, seed
uniform float uTime;
uniform float uMode;
varying vec3 vColor;
varying float vAlpha;
void main() {
  gl_Position = vec4(aData.xy, 0.0, 1.0);
  float twinkle = 0.6 + 0.4 * sin(uTime * (0.6 + aData.w * 1.6) + aData.w * 60.0);
  gl_PointSize = aData.z * twinkle;
  // Tema branco: estrelas de fundo também pretas (sem laranja/cobre).
  vColor = (uMode > 0.5) ? vec3(0.03, 0.03, 0.03) : vec3(0.97, 0.94, 0.89);
  vAlpha = ((uMode > 0.5) ? 0.55 : 0.75) * twinkle;
}`;

const POINT_FS = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float a = smoothstep(0.5, 0.08, d) * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor, a);
}`;

// Desenha a galáxia atrás de tudo, cobrindo a tela inteira sem faixas.
export function GalaxyBackground({ theme }: { theme: ThemeName }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) return;

    // Spiral galaxy: 3 arms, differential rotation, sharp points.
    const N = 10500;
    const galaxy = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const arm = i % 3;
      const r = Math.pow(Math.random(), 0.58) * 1.3 + 0.02;
      const spin = r * 2.6;
      const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.15 * (0.3 + r);
      const angle = (arm / 3) * Math.PI * 2 + spin + spread;
      const rr = Math.max(0.01, r + (Math.random() - 0.5) * 0.09 * (0.4 + r));
      galaxy.set([rr, angle, 1.0 + Math.random() * 2.2, Math.random()], i * 4);
    }
    const S = 2200;
    const stars = new Float32Array(S * 4);
    for (let i = 0; i < S; i++) {
      stars.set(
        [Math.random() * 2 - 1, Math.random() * 2 - 1, 0.8 + Math.random() * 1.7, Math.random()],
        i * 4,
      );
    }

    const galaxyProg = program(gl, GALAXY_VS, POINT_FS);
    const starProg = program(gl, STAR_VS, POINT_FS);
    const galaxyBuf = buffer(gl, galaxy);
    const starBuf = buffer(gl, stars);

    let raf = 0;
    const start = performance.now();
    const still = reducedMotion();

    const draw = (now: number) => {
      const { w, h } = fitCanvas(canvas);
      gl.viewport(0, 0, w, h);
      const mode = themeRef.current === "white" ? 1 : 0;
      if (mode === 1) gl.clearColor(0.98, 0.976, 0.969, 1);
      else gl.clearColor(0.016, 0.014, 0.013, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      if (mode === 1) gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      const t = still ? 14 : (now - start) / 1000;

      gl.useProgram(starProg);
      attrib(gl, starProg, starBuf, "aData", 4);
      gl.uniform1f(gl.getUniformLocation(starProg, "uTime"), t);
      gl.uniform1f(gl.getUniformLocation(starProg, "uMode"), mode);
      gl.drawArrays(gl.POINTS, 0, S);

      gl.useProgram(galaxyProg);
      attrib(gl, galaxyProg, galaxyBuf, "aData", 4);
      gl.uniform1f(gl.getUniformLocation(galaxyProg, "uTime"), t);
      gl.uniform1f(gl.getUniformLocation(galaxyProg, "uAspect"), w / h);
      gl.uniform1f(gl.getUniformLocation(galaxyProg, "uMode"), mode);
      // Soft amber nebula body under the sharp stars (stars stay crisp).
      gl.uniform1f(gl.getUniformLocation(galaxyProg, "uNebula"), 1);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.uniform1f(gl.getUniformLocation(galaxyProg, "uNebula"), 0);
      gl.drawArrays(gl.POINTS, 0, N);

      if (!still && !document.hidden) raf = requestAnimationFrame(draw);
      else if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onResize = () => {
      if (still) requestAnimationFrame(draw);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
      style={{ zIndex: 0 }}
    />
  );
}

// ============ BURACO NEGRO / BRANCO 3D (arrastável + rolagem) ============

type Palette = {
  sphere: [number, number, number];
  rim: [number, number, number];
  diskInner: [number, number, number];
  diskOuter: [number, number, number];
  particle: [number, number, number];
  jet: [number, number, number];
  additive: boolean;
};

const PALETTES: Record<ThemeName, Palette> = {
  black: {
    sphere: [0.01, 0.01, 0.012],
    rim: [0.95, 0.72, 0.45],
    diskInner: [1.0, 0.88, 0.68],
    diskOuter: [0.78, 0.47, 0.24],
    particle: [0.93, 0.90, 0.86],
    jet: [0.92, 0.70, 0.44],
    additive: true,
  },
  white: {
    // Tema branco (pedido do Daniel): só o núcleo continua branco; disco,
    // partículas, anel e jatos ficam PRETOS, sem nenhum laranja/cobre,
    // porque o buraco quase não aparecia no fundo claro.
    sphere: [0.995, 0.99, 0.985],
    rim: [0.02, 0.02, 0.02],
    diskInner: [0.14, 0.14, 0.14],
    diskOuter: [0.01, 0.01, 0.01],
    particle: [0.02, 0.02, 0.02],
    jet: [0.02, 0.02, 0.02],
    additive: false,
  },
};

const HOLE_VS = `
attribute vec3 aPos;
attribute vec2 aPolar; // radius, angle (disk/ring) or normal-ish data
uniform mat4 uMVP;
uniform mat4 uModel;
varying vec3 vWorld;
varying vec2 vPolar;
varying vec3 vNormal;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vPolar = aPolar;
  vNormal = normalize(mat3(uModel) * normalize(aPos + vec3(0.0, 0.0001, 0.0)));
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;

const SPHERE_FS = `
precision mediump float;
uniform vec3 uSphere;
uniform vec3 uRim;
uniform float uWhite; // 1 only in the white theme
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec3 viewDir = normalize(vec3(0.0, 0.0, 7.2) - vWorld);
  float fres = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.6);
  vec3 col = uSphere + uRim * fres * 0.85;
  if (uWhite > 0.5) {
    // White nucleus shaded toward graphite at the limb, so its sphere
    // volume and silhouette read against the light background.
    col = mix(uSphere, uRim, smoothstep(0.25, 1.0, fres) * 0.92);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const DISK_FS = `
precision mediump float;
uniform float uTime;
uniform vec3 uInner;
uniform vec3 uOuter;
uniform float uDisperse;
varying vec3 vWorld;
varying vec2 vPolar;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float r = vPolar.x;
  float ang = vPolar.y - uTime * (1.15 / pow(r, 1.5));
  float bands = 0.55 + 0.45 * sin(ang * 9.0 + sin(r * 14.0) * 2.2 + hash(floor(r * 22.0)) * 6.28);
  float streaks = 0.65 + 0.35 * sin(ang * 42.0 - r * 26.0);
  float radial = smoothstep(1.22, 1.55, r) * (1.0 - smoothstep(1.95, 2.75, r));
  float doppler = 0.72 + 0.55 * clamp(-vWorld.x / 2.4, -1.0, 1.0) * 0.5 + 0.28 * clamp(-vWorld.x / 2.4, 0.0, 1.0);
  vec3 col = mix(uInner, uOuter, smoothstep(1.25, 2.6, r));
  float a = radial * bands * streaks * doppler;
  a *= 0.88 - uDisperse * 0.35;
  gl_FragColor = vec4(col * (0.75 + doppler * 0.45), a);
}`;

const RING_FS = `
precision mediump float;
uniform vec3 uRim;
varying vec2 vPolar;
void main() {
  float d = abs(vPolar.x - 1.13);
  float a = smoothstep(0.075, 0.0, d) * 0.95;
  gl_FragColor = vec4(uRim * 1.15, a);
}`;

const PARTICLE_VS = `
attribute vec4 aData; // radius, angle, yOffset, seed
uniform float uTime;
uniform mat4 uMVP;
uniform float uDisperse;
uniform float uExpel; // 1 for white hole: particles stream outward
uniform vec3 uColor;
uniform vec3 uColor2;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float r = aData.x;
  float ang = aData.y + uTime * (1.15 / pow(r, 1.5)) * (1.0 - uExpel * 0.55);
  float rr = r * (1.0 + uDisperse * (0.10 + aData.w * 0.30));
  if (uExpel > 0.5) {
    float cycle = fract(uTime * 0.07 * (0.5 + aData.w) + aData.w * 7.0);
    rr = mix(1.15, 2.95, pow(cycle, 0.8));
  }
  vec3 pos = vec3(cos(ang) * rr, aData.z * (1.0 + uDisperse * 2.2), sin(ang) * rr);
  gl_Position = uMVP * vec4(pos, 1.0);
  float size = (1.4 + aData.w * 2.4) * (3.4 / max(1.2, gl_Position.w));
  gl_PointSize = clamp(size, 1.0, 5.5);
  vColor = mix(uColor, uColor2, aData.w);
  vAlpha = (0.35 + aData.w * 0.6) * (1.0 - smoothstep(2.3, 3.0, rr) * 0.7);
}`;

const JET_VS = `
attribute vec4 aData; // seed, angle, radial, speed
uniform float uTime;
uniform mat4 uMVP;
uniform vec3 uColor;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float dir = aData.x > 0.5 ? 1.0 : -1.0;
  float cycle = fract(uTime * 0.16 * aData.w + aData.x * 13.7);
  float y = dir * (0.55 + cycle * 2.15);
  float spread = 0.05 + cycle * 0.34;
  vec3 pos = vec3(cos(aData.y) * aData.z * spread, y, sin(aData.y) * aData.z * spread);
  gl_Position = uMVP * vec4(pos, 1.0);
  gl_PointSize = clamp((1.2 + aData.z * 2.0) * (3.2 / max(1.2, gl_Position.w)), 1.0, 4.5);
  vColor = uColor;
  vAlpha = (1.0 - cycle) * 0.8;
}`;

function mat4Perspective(fov: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fov / 2);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

function mat4Multiply(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += (a[k * 4 + r] ?? 0) * (b[c * 4 + k] ?? 0);
      out[c * 4 + r] = s;
    }
  }
  return out;
}

function modelMatrix(rotX: number, rotY: number, scale: number, zOff: number): Float32Array {
  const cx = Math.cos(rotX), sx = Math.sin(rotX);
  const cy = Math.cos(rotY), sy = Math.sin(rotY);
  // M = T(0,0,zOff) * Rx * Ry * S
  const m = new Float32Array(16);
  m[0] = cy * scale;
  m[1] = sx * sy * scale;
  m[2] = -cx * sy * scale;
  m[4] = 0;
  m[5] = cx * scale;
  m[6] = sx * scale;
  m[8] = sy * scale;
  m[9] = -sx * cy * scale;
  m[10] = cx * cy * scale;
  m[14] = zOff;
  m[15] = 1;
  return m;
}

function sphereGeometry(radius: number, latSegs: number, lonSegs: number) {
  const pos: number[] = [];
  const polar: number[] = [];
  for (let i = 0; i < latSegs; i++) {
    const t0 = (i / latSegs) * Math.PI;
    const t1 = ((i + 1) / latSegs) * Math.PI;
    for (let j = 0; j < lonSegs; j++) {
      const p0 = (j / lonSegs) * Math.PI * 2;
      const p1 = ((j + 1) / lonSegs) * Math.PI * 2;
      const quad: Array<[number, number]> = [
        [t0, p0], [t1, p0], [t1, p1],
        [t0, p0], [t1, p1], [t0, p1],
      ];
      for (const [t, p] of quad) {
        pos.push(
          radius * Math.sin(t) * Math.cos(p),
          radius * Math.cos(t),
          radius * Math.sin(t) * Math.sin(p),
        );
        polar.push(radius, p);
      }
    }
  }
  return { pos: new Float32Array(pos), polar: new Float32Array(polar), count: pos.length / 3 };
}

function diskGeometry(inner: number, outer: number, rings: number, segs: number) {
  const pos: number[] = [];
  const polar: number[] = [];
  for (let i = 0; i < rings; i++) {
    const r0 = inner + ((outer - inner) * i) / rings;
    const r1 = inner + ((outer - inner) * (i + 1)) / rings;
    for (let j = 0; j < segs; j++) {
      const a0 = (j / segs) * Math.PI * 2;
      const a1 = ((j + 1) / segs) * Math.PI * 2;
      const quad: Array<[number, number]> = [
        [r0, a0], [r1, a0], [r1, a1],
        [r0, a0], [r1, a1], [r0, a1],
      ];
      for (const [r, a] of quad) {
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
        polar.push(r, a);
      }
    }
  }
  return { pos: new Float32Array(pos), polar: new Float32Array(polar), count: pos.length / 3 };
}

function ringGeometry(inner: number, outer: number, segs: number) {
  // Billboard annulus in the XY plane (camera-facing photon ring).
  const pos: number[] = [];
  const polar: number[] = [];
  for (let j = 0; j < segs; j++) {
    const a0 = (j / segs) * Math.PI * 2;
    const a1 = ((j + 1) / segs) * Math.PI * 2;
    const quad: Array<[number, number]> = [
      [inner, a0], [outer, a0], [outer, a1],
      [inner, a0], [outer, a1], [inner, a1],
    ];
    for (const [r, a] of quad) {
      pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      polar.push(r, a);
    }
  }
  return { pos: new Float32Array(pos), polar: new Float32Array(polar), count: pos.length / 3 };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Desenha o buraco negro/branco do hero, conforme o tema escolhido.
export function BlackHole({ theme, label }: { theme: ThemeName; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
    if (!gl) return;

    const sphereProg = program(gl, HOLE_VS, SPHERE_FS);
    const diskProg = program(gl, HOLE_VS, DISK_FS);
    const ringProg = program(gl, HOLE_VS, RING_FS);
    const particleProg = program(gl, PARTICLE_VS, POINT_FS);
    const jetProg = program(gl, JET_VS, POINT_FS);

    const sphere = sphereGeometry(1, 40, 56);
    const disk = diskGeometry(1.22, 2.75, 26, 180);
    const ring = ringGeometry(1.02, 1.26, 128);
    const spherePos = buffer(gl, sphere.pos);
    const spherePolar = buffer(gl, sphere.polar);
    const diskPos = buffer(gl, disk.pos);
    const diskPolar = buffer(gl, disk.polar);
    const ringPos = buffer(gl, ring.pos);
    const ringPolar = buffer(gl, ring.polar);

    const NP = 7500;
    const particles = new Float32Array(NP * 4);
    for (let i = 0; i < NP; i++) {
      const r = 1.24 + Math.pow(Math.random(), 1.35) * 1.62;
      const y = (Math.random() + Math.random() - 1) * 0.055 * (0.4 + r * 0.35);
      particles.set([r, Math.random() * Math.PI * 2, y, Math.random()], i * 4);
    }
    const particleBuf = buffer(gl, particles);

    const NJ = 1100;
    const jets = new Float32Array(NJ * 4);
    for (let i = 0; i < NJ; i++) {
      jets.set(
        [Math.random(), Math.random() * Math.PI * 2, Math.random(), 0.6 + Math.random()],
        i * 4,
      );
    }
    const jetBuf = buffer(gl, jets);

    // Interaction state: drag with inertia + scroll reaction.
    let rotY = -0.35;
    let rotX = 0.34;
    let velY = 0.0016;
    let velX = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let scrollBoost = 0;
    let lastScrollY = window.scrollY;
    let palette = PALETTES[themeRef.current];
    const still = reducedMotion();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.008;
      rotX = Math.max(-0.15, Math.min(1.15, rotX + dy * 0.005));
      velY = dx * 0.008;
      velX = dy * 0.005;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onScroll = () => {
      const y = window.scrollY;
      scrollBoost = Math.min(1, Math.abs(y - lastScrollY) / 220);
      rotY += (y - lastScrollY) * 0.0016;
      lastScrollY = y;
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("scroll", onScroll, { passive: true });

    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const { w, h } = fitCanvas(canvas);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);

      // Transição suave de paleta entre os temas — EXCETO ao entrar no
      // tema branco: aí a troca é imediata (preto na hora, sem o laranja
      // desbotando aos poucos), como o Daniel pediu.
      const target = PALETTES[themeRef.current];
      if (themeRef.current === "white") {
        palette = target;
      } else {
        const k = 0.07;
        palette = {
          sphere: lerp3(palette.sphere, target.sphere, k),
          rim: lerp3(palette.rim, target.rim, k),
          diskInner: lerp3(palette.diskInner, target.diskInner, k),
          diskOuter: lerp3(palette.diskOuter, target.diskOuter, k),
          particle: lerp3(palette.particle, target.particle, k),
          jet: lerp3(palette.jet, target.jet, k),
          additive: target.additive,
        };
      }
      if (palette.additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      if (!dragging && !still) {
        rotY += velY;
        rotX = Math.max(-0.15, Math.min(1.15, rotX + velX));
        velY += (0.0016 - velY) * 0.02;
        velX *= 0.94;
        rotX += (0.34 - rotX) * 0.004;
      }
      scrollBoost *= 0.94;
      const disperse = scrollBoost;

      const aspect = w / h;
      // Encaixa o sistema INTEIRO na área de desenho, com margem, para o
      // disco nunca ser fatiado nas bordas: a maior largura é ~3,0 unidades
      // (disco 2,75, partículas/jatos até ~2,95) e a meia-altura visível na
      // distância do buraco é tan(fov/2) * 7,2. A menor dimensão manda.
      const fov = 0.74;
      const visibleHalf = Math.tan(fov / 2) * 7.2;
      const scale = (visibleHalf * 0.95 * Math.min(1, aspect)) / 3.0;
      const proj = mat4Perspective(fov, aspect, 0.1, 40);
      const model = modelMatrix(rotX, rotY, scale, -7.2);
      const mvp = mat4Multiply(proj, model);
      const t = still ? 8 : (now - start) / 1000;

      const setCommon = (prog: WebGLProgram) => {
        gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uMVP"), false, mvp);
        gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uModel"), false, model);
      };

      // 1) Sphere first, writing depth: it occludes the disk behind it.
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.useProgram(sphereProg);
      setCommon(sphereProg);
      attrib(gl, sphereProg, spherePos, "aPos", 3);
      attrib(gl, sphereProg, spherePolar, "aPolar", 2);
      gl.uniform3fv(gl.getUniformLocation(sphereProg, "uSphere"), palette.sphere);
      gl.uniform3fv(gl.getUniformLocation(sphereProg, "uRim"), palette.rim);
      gl.uniform1f(
        gl.getUniformLocation(sphereProg, "uWhite"),
        themeRef.current === "white" ? 1 : 0,
      );
      gl.drawArrays(gl.TRIANGLES, 0, sphere.count);

      // 2) Continuous accretion disk (front arc crosses the sphere).
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.useProgram(diskProg);
      setCommon(diskProg);
      attrib(gl, diskProg, diskPos, "aPos", 3);
      attrib(gl, diskProg, diskPolar, "aPolar", 2);
      gl.uniform1f(gl.getUniformLocation(diskProg, "uTime"), t);
      gl.uniform1f(gl.getUniformLocation(diskProg, "uDisperse"), disperse);
      gl.uniform3fv(gl.getUniformLocation(diskProg, "uInner"), palette.diskInner);
      gl.uniform3fv(gl.getUniformLocation(diskProg, "uOuter"), palette.diskOuter);
      gl.drawArrays(gl.TRIANGLES, 0, disk.count);

      // 3) Chrome disk particles (expelled outward for the white hole).
      gl.useProgram(particleProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(particleProg, "uMVP"), false, mvp);
      attrib(gl, particleProg, particleBuf, "aData", 4);
      gl.uniform1f(gl.getUniformLocation(particleProg, "uTime"), t);
      gl.uniform1f(gl.getUniformLocation(particleProg, "uDisperse"), disperse);
      gl.uniform1f(
        gl.getUniformLocation(particleProg, "uExpel"),
        themeRef.current === "white" ? 1 : 0,
      );
      gl.uniform3fv(gl.getUniformLocation(particleProg, "uColor"), palette.particle);
      gl.uniform3fv(gl.getUniformLocation(particleProg, "uColor2"), palette.diskOuter);
      gl.drawArrays(gl.POINTS, 0, NP);

      // 4) Polar jets.
      gl.useProgram(jetProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(jetProg, "uMVP"), false, mvp);
      attrib(gl, jetProg, jetBuf, "aData", 4);
      gl.uniform1f(gl.getUniformLocation(jetProg, "uTime"), t);
      gl.uniform3fv(gl.getUniformLocation(jetProg, "uColor"), palette.jet);
      gl.drawArrays(gl.POINTS, 0, NJ);

      // 5) Photon ring, camera-facing around the silhouette.
      const ringModel = modelMatrix(0, 0, scale, -7.2);
      const ringMvp = mat4Multiply(proj, ringModel);
      gl.useProgram(ringProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(ringProg, "uMVP"), false, ringMvp);
      gl.uniformMatrix4fv(gl.getUniformLocation(ringProg, "uModel"), false, ringModel);
      attrib(gl, ringProg, ringPos, "aPos", 3);
      attrib(gl, ringProg, ringPolar, "aPolar", 2);
      gl.uniform3fv(gl.getUniformLocation(ringProg, "uRim"), palette.rim);
      gl.drawArrays(gl.TRIANGLES, 0, ring.count);

      gl.depthMask(true);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      style={{ touchAction: "pan-y" }}
    />
  );
}
