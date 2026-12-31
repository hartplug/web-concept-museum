/**
 * Stable Fluids on WebGL2 (Jos Stam, SIGGRAPH 1999), written from scratch.
 * Inspired by Pavel Dobryakov's MIT-licensed WebGL-Fluid-Simulation.
 * Order per frame: splat, advect, divergence, 20 Jacobi pressure steps, project, display.
 */
const SIM = [256, 144] as const, DYE = [1024, 576] as const;
const ITERATIONS = 20, VELOCITY_DISSIPATION = 0.18, DENSITY_DISSIPATION = 0.72, RADIUS = 0.0028, FORCE = 6000;

interface Fbo { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }
interface Pointer { x: number; y: number; dx: number; dy: number; color: number[]; moved: boolean }

const VERT = `#version 300 es
precision highp float; in vec2 p; uniform vec2 uTexel; out vec2 vUv, vL, vR, vT, vB;
void main(){ vUv = p * .5 + .5; vL = vUv - vec2(uTexel.x, 0.); vR = vUv + vec2(uTexel.x, 0.); vT = vUv + vec2(0., uTexel.y); vB = vUv - vec2(0., uTexel.y); gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 vUv, vL, vR, vT, vB; out vec4 o;
`;
const FRAG = {
  splat: `uniform sampler2D uTarget; uniform vec3 uColor; uniform vec2 uPoint; uniform float uRadius, uAspect;
    void main(){ vec2 p = vUv - uPoint; p.x *= uAspect; o = vec4(texture(uTarget, vUv).xyz + exp(-dot(p,p)/uRadius) * uColor, 1.); }`,
  advect: `uniform sampler2D uVelocity, uSource; uniform vec2 uSim; uniform float uDt, uDissipation;
    void main(){ vec2 c = vUv - uDt * texture(uVelocity, vUv).xy * uSim; o = texture(uSource, c) / (1. + uDissipation * uDt); }`,
  divergence: `uniform sampler2D uVelocity;
    void main(){ float L = texture(uVelocity, vL).x, R = texture(uVelocity, vR).x, T = texture(uVelocity, vT).y, B = texture(uVelocity, vB).y; vec2 C = texture(uVelocity, vUv).xy;
      if (vL.x < 0.) L = -C.x; if (vR.x > 1.) R = -C.x; if (vT.y > 1.) T = -C.y; if (vB.y < 0.) B = -C.y; o = vec4(.5 * (R - L + T - B), 0., 0., 1.); }`,
  clear: `uniform sampler2D uPressure; void main(){ o = .8 * texture(uPressure, vUv); }`,
  pressure: `uniform sampler2D uPressure, uDivergence;
    void main(){ o = vec4((texture(uPressure, vL).x + texture(uPressure, vR).x + texture(uPressure, vT).x + texture(uPressure, vB).x - texture(uDivergence, vUv).x) * .25, 0., 0., 1.); }`,
  gradient: `uniform sampler2D uPressure, uVelocity;
    void main(){ vec2 v = texture(uVelocity, vUv).xy; v -= vec2(texture(uPressure, vR).x - texture(uPressure, vL).x, texture(uPressure, vT).x - texture(uPressure, vB).x); o = vec4(v, 0., 1.); }`,
  display: `uniform sampler2D uDye; void main(){ vec3 c = texture(uDye, vUv).rgb;
    vec3 n = normalize(vec3(length(texture(uDye, vL).rgb) - length(texture(uDye, vR).rgb), length(texture(uDye, vB).rgb) - length(texture(uDye, vT).rgb), .22));
    c *= .72 + .5 * max(0., dot(n, normalize(vec3(.4,.6,.8)))); c = pow(c / (1. + c * .35), vec3(.92)); o = vec4(c + vec3(.0196), 1.); }`,
};

const hsv = (h: number, s: number, v: number) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); });

export function createFluid(canvas: HTMLCanvasElement, reduced: boolean) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('OES_texture_float_linear');

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const programs = Object.fromEntries(Object.entries(FRAG).map(([k, src]) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + src));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n); }
    return [k, { p, u }];
  })) as Record<keyof typeof FRAG, { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }>;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const fbo = (w: number, h: number, internal: number, format: number, filter: number): Fbo => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Float framebuffer unsupported');
    return { fbo: f, tex, w, h };
  };
  const double = (...a: Parameters<typeof fbo>) => { const d = { read: fbo(...a), write: fbo(...a), swap() { [d.read, d.write] = [d.write, d.read]; } }; return d; };
  const velocity = double(SIM[0], SIM[1], gl.RG16F, gl.RG, gl.LINEAR);
  const dye = double(DYE[0], DYE[1], gl.RGBA16F, gl.RGBA, gl.LINEAR);
  const divergence = fbo(SIM[0], SIM[1], gl.R16F, gl.RED, gl.NEAREST);
  const pressure = double(SIM[0], SIM[1], gl.R16F, gl.RED, gl.NEAREST);

  let cur = programs.splat;
  const use = (k: keyof typeof FRAG, texel: Fbo) => { cur = programs[k]; gl.useProgram(cur.p); gl.uniform2f(cur.u.uTexel, 1 / texel.w, 1 / texel.h); };
  const tex = (name: string, f: Fbo, unit: number) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.uniform1i(cur.u[name], unit); };
  const draw = (target: Fbo | null) => {
    gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const splat = (x: number, y: number, dx: number, dy: number, color: number[], r = RADIUS) => {
    use('splat', velocity.read);
    gl.uniform2f(cur.u.uPoint, x, y); gl.uniform1f(cur.u.uRadius, r); gl.uniform1f(cur.u.uAspect, canvas.width / canvas.height);
    tex('uTarget', velocity.read, 0); gl.uniform3f(cur.u.uColor, dx, dy, 0); draw(velocity.write); velocity.swap();
    tex('uTarget', dye.read, 0); gl.uniform3f(cur.u.uColor, color[0], color[1], color[2]); draw(dye.write); dye.swap();
  };
  // Hues lean to teal, ember and violet so strokes sit well beside the cream type.
  const hues = [0.5, 0.06, 0.74, 0.55, 0.02, 0.88, 0.45];
  let hueAt = 0;
  const color = (v: number) => hsv((hues[hueAt++ % hues.length] + Math.random() * 0.05) % 1, 0.86, v);
  const auto = () => { const a = Math.random() * 6.28, f = 700 + Math.random() * 900; splat(0.12 + Math.random() * 0.76, 0.15 + Math.random() * 0.7, Math.cos(a) * f, Math.sin(a) * f, color(1.1), RADIUS * 2.2); };

  const step = (dt: number) => {
    use('advect', velocity.read);
    gl.uniform2f(cur.u.uSim, 1 / SIM[0], 1 / SIM[1]); gl.uniform1f(cur.u.uDt, dt); gl.uniform1f(cur.u.uDissipation, VELOCITY_DISSIPATION);
    tex('uVelocity', velocity.read, 0); tex('uSource', velocity.read, 1); draw(velocity.write); velocity.swap();
    gl.uniform1f(cur.u.uDissipation, DENSITY_DISSIPATION);
    tex('uVelocity', velocity.read, 0); tex('uSource', dye.read, 1); draw(dye.write); dye.swap();
    use('divergence', velocity.read); tex('uVelocity', velocity.read, 0); draw(divergence);
    use('clear', pressure.read); tex('uPressure', pressure.read, 0); draw(pressure.write); pressure.swap();
    use('pressure', pressure.read); tex('uDivergence', divergence, 1);
    for (let i = 0; i < ITERATIONS; i++) { tex('uPressure', pressure.read, 0); draw(pressure.write); pressure.swap(); }
    use('gradient', velocity.read); tex('uPressure', pressure.read, 0); tex('uVelocity', velocity.read, 1); draw(velocity.write); velocity.swap();
  };
  const show = () => { use('display', dye.read); tex('uDye', dye.read, 0); draw(null); };

  const pointers = new Map<number, Pointer>();
  let idle = 0;
  const pos = (e: PointerEvent) => [e.clientX / innerWidth, 1 - e.clientY / innerHeight];
  const move = (e: PointerEvent) => {
    const [x, y] = pos(e);
    let p = pointers.get(e.pointerId);
    if (!p) { p = { x, y, dx: 0, dy: 0, color: color(0.42), moved: false }; pointers.set(e.pointerId, p); }
    p.dx += (x - p.x) * FORCE; p.dy += (y - p.y) * FORCE; p.x = x; p.y = y; p.moved = true; idle = 0;
  };
  const down = (e: PointerEvent) => { const [x, y] = pos(e); pointers.set(e.pointerId, { x, y, dx: 0, dy: 0, color: color(0.6), moved: false }); };
  const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') pointers.delete(e.pointerId); };
  addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);

  const resize = () => { const d = Math.min(devicePixelRatio, 2); canvas.width = Math.max(1, innerWidth * d); canvas.height = Math.max(1, innerHeight * d); };
  resize(); addEventListener('resize', resize);
  for (let i = 0; i < 6; i++) auto();
  // Let the first strokes develop so the page never opens on bare dots.
  for (let i = 0; i < 50; i++) { step(0.016); if (i === 20) { auto(); auto(); } }
  show();

  return {
    frame(dt: number) {
      pointers.forEach((p) => { if (p.moved) { splat(p.x, p.y, p.dx, p.dy, p.color); p.moved = false; p.dx = p.dy = 0; } });
      idle += dt;
      if (reduced) { if (idle > 1) return show(); }
      else if (idle > 1.5) { auto(); idle = 0.6; }
      step(dt); show();
    },
    dispose() {
      removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('resize', resize);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
