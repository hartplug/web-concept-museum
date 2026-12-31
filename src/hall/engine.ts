import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { concepts, type Concept } from '../concepts/registry';
import { asset } from '../lib/env';
import { clamp, easeInOut, easeOut, lerp, seeded } from '../lib/math';
import { NOISE, studioEnv } from '../lib/scene';
import { sculpture } from './objects';

const R = 24, OPEN = 4, SPRING = 3.2, DEPTH = 1.7, TOP = 10.5;
const PANEL_W = 6.4, PANEL_H = 4, PANEL_Y = 2.72;

export interface HallOptions {
  concepts: Concept[];
  start: number;
  reduced: boolean;
  intro: boolean;
  onActive(i: number): void;
  onEnter(i: number): void;
  onFail(): void;
}
export interface Hall {
  goTo(i: number): void;
  step(d: number): void;
  setWide(w: boolean): void;
  setReduced(r: boolean): void;
  setRunning(r: boolean): void;
  dive(): Promise<void>;
  surface(): void;
  dispose(): void;
}

/** Plaster shading, solved analytically so the coloured niches cost no real lights. */
const plaster = {
  vertex: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normal; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; gl_Position = projectionMatrix * m; }',
  fragment: /* glsl */ `
    varying vec3 vP, vN, vV; uniform vec3 wash, air; uniform float focus, t; ${NOISE}
    float arch(vec2 p){ return p.y > ${SPRING.toFixed(1)} ? length(p - vec2(0., ${SPRING.toFixed(1)})) - ${OPEN.toFixed(1)} : abs(p.x) - ${OPEN.toFixed(1)}; }
    void main(){
      float d = arch(vP.xy), grain = .955 + .06 * fbm(vP.xy * 2.3 + vP.z) + .02 * hash(floor(vP.xy * 90.));
      float up = smoothstep(-1., ${TOP.toFixed(1)}, vP.y);
      vec3 stone = vec3(.44, .405, .37) * grain, lamp = wash * (.40 + .52 * focus), c;
      if (vP.z < -${(DEPTH - 0.05).toFixed(2)}) {
        // Niche back: hidden light along the arch edge, the panel's soft shadow in the middle.
        vec2 q = abs(vP.xy - vec2(0., ${PANEL_Y.toFixed(2)})) - vec2(${(PANEL_W / 2).toFixed(1)}, ${(PANEL_H / 2).toFixed(1)});
        float s = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
        float edge = exp(d * .85), halo = exp(-max(s, 0.) * 1.5);
        c = lamp * (.20 + 1.15 * edge + .55 * halo * smoothstep(-.1, .5, s)) + vec3(1., .96, .9) * .06; c *= grain;
      } else if (abs(vN.z) < .5) {
        float k = clamp(-vP.z / ${DEPTH.toFixed(1)}, 0., 1.); c = mix(stone * (.34 + .3 * up), lamp * 1.12 + stone * .1, smoothstep(0., .85, k)) * grain;
      } else {
        c = stone * (.10 + .55 * up * up) + lamp * .5 * exp(-max(d, 0.) * 1.5) + wash * .02;
        c *= 1. - .3 * smoothstep(${(R * Math.tan(Math.PI / concepts.length) - 0.5).toFixed(2)}, ${(R * Math.tan(Math.PI / concepts.length)).toFixed(2)}, abs(vP.x));
      }
      c *= .55 + .45 * smoothstep(0., .5, vP.y);
      c = mix(c, air, 1. - exp(-pow(length(vV) * .0155, 2.)));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

function nameplate(c: Concept) {
  const w = 1024, h = 256, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d')!; const col = new THREE.Color(c.wash), light = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722 > 0.42; x.fillStyle = light ? '#1d1a18' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 132; do { size -= 4; x.font = `600 ${size}px "Schibsted Grotesk Variable", sans-serif`; } while (x.measureText(c.name).width > w - 60);
  x.letterSpacing = '-3px'; x.fillText(c.name, w / 2, h / 2);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
}

export function createHall(canvas: HTMLCanvasElement, opt: HallOptions): Hall {
  const N = opt.concepts.length, STEP = (Math.PI * 2) / N, compact = Math.min(innerWidth, innerHeight) < 700;
  let reduced = opt.reduced, running = true, disposed = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.5 : 1.75)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 120), air = new THREE.Color('#2b2724'), washNow = new THREE.Color(opt.concepts[opt.start].wash);
  scene.background = air; scene.fog = new THREE.FogExp2(0x2b2724, 0.0155);
  const env = studioEnv(renderer, [{ pos: [0, 12, 0], size: [9, 9], color: '#fff3e4', power: 7 }, { pos: [-11, 3, 4], size: [3, 8], color: '#ffffff', power: 2.6 }, { pos: [11, 2, 5], size: [2, 8], color: '#ffe2c6', power: 3 }, { pos: [0, 1, -12], size: [8, 5], color: '#ffffff', power: 1.6 }], '#2c2825');
  const sun = new THREE.DirectionalLight('#fff1df', 1.5); sun.position.set(2, 14, 3); scene.add(sun, new THREE.HemisphereLight('#fff5ea', '#4a4038', 0.7));

  // Shared bay geometry: a wall with a deep arched niche cut into it.
  const half = R * Math.tan(Math.PI / N) + 0.005, wall = new THREE.Shape([[-half, 0], [half, 0], [half, TOP], [-half, TOP]].map(([x, y]) => new THREE.Vector2(x, y))), hole = new THREE.Path();
  hole.moveTo(-OPEN, 0.001); hole.lineTo(-OPEN, SPRING); hole.absarc(0, SPRING, OPEN, Math.PI, 0, true); hole.lineTo(OPEN, 0.001); hole.closePath(); wall.holes.push(hole);
  const wallGeo = new THREE.ExtrudeGeometry(wall, { depth: DEPTH, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -DEPTH), backGeo = new THREE.PlaneGeometry(OPEN * 2 + 0.6, 8).translate(0, 4, -DEPTH);
  const frameGeo = new THREE.BoxGeometry(PANEL_W + 0.14, PANEL_H + 0.14, 0.12), panelGeo = new THREE.PlaneGeometry(PANEL_W, PANEL_H), plateGeo = new THREE.PlaneGeometry(4.4, 1.1), plinthGeo = new THREE.BoxGeometry(1.15, 1.05, 1.15);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#15120f', roughness: 0.4, metalness: 0.5, envMap: env }), plinthMat = new THREE.MeshStandardMaterial({ color: '#b9afa4', roughness: 0.85, envMap: env, envMapIntensity: 0.5 });
  const loader = new THREE.TextureLoader(), panels: THREE.Mesh[] = [];
  const airU = { value: air };
  const bays = opt.concepts.map((c, i) => {
    const a = i * STEP, g = new THREE.Group(); g.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R); g.rotation.y = -a; scene.add(g);
    const u = { wash: { value: new THREE.Color(c.wash) }, focus: { value: 0 }, t: { value: 0 }, air: airU };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: plaster.vertex, fragmentShader: plaster.fragment });
    g.add(new THREE.Mesh(wallGeo, mat), new THREE.Mesh(backGeo, mat));
    const mount = new THREE.Group(); mount.position.set(0, PANEL_Y, -0.85); g.add(mount);
    const frame = new THREE.Mesh(frameGeo, frameMat); frame.position.z = -0.075;
    const pm = new THREE.MeshBasicMaterial({ color: '#1a1714', toneMapped: false }); const panel = new THREE.Mesh(panelGeo, pm); panel.userData.i = i; panels.push(panel); mount.add(frame, panel);
    const base = new THREE.Color('#1a1714'); let loaded = false;
    loader.load(asset(`posters/${c.id}.jpg`), (tx) => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; pm.map = tx; pm.needsUpdate = true; loaded = true; });
    const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ map: nameplate(c), transparent: true, depthWrite: false, toneMapped: false })); plate.position.set(0, 5.72, -DEPTH + 0.04); g.add(plate);
    const s = sculpture(c, env, compact); s.group.position.set(3.72, 1.98, 2.5); s.group.scale.setScalar(0.82); const pl = new THREE.Mesh(plinthGeo, plinthMat); pl.position.set(3.72, 0.525, 2.5); g.add(s.group, pl);
    return { g, u, pm, base, mount, s, isLoaded: () => loaded };
  });
  void document.fonts.load('600 100px "Schibsted Grotesk Variable"').then(() => { if (disposed) return; bays.forEach((b, i) => { const plate = b.g.children[3] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; plate.material.map?.dispose(); plate.material.map = nameplate(opt.concepts[i]); }); });

  // Ceiling with a bright oculus, and a cornice to finish the wall.
  const ceil = new THREE.Mesh(new THREE.RingGeometry(7, R + 3, 96, 1), new THREE.ShaderMaterial({ uniforms: { air: airU, wash: { value: washNow } }, side: THREE.DoubleSide, vertexShader: 'varying vec3 p; varying vec3 v; void main(){ p = position; vec4 m = modelViewMatrix * vec4(position,1.); v = m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec3 p, v; uniform vec3 air, wash; void main(){ float r = length(p.xy); vec3 c = vec3(.62,.585,.55) * (.13 + .95 * exp(-(r - 7.) * .34)) + wash * .05; c = mix(c, air, 1. - exp(-pow(length(v) * .0155, 2.))); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); ceil.rotation.x = Math.PI / 2; ceil.position.y = TOP; scene.add(ceil);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2.6, 96, 1, true), new THREE.MeshBasicMaterial({ color: '#f3e6d4', side: THREE.BackSide, fog: false })); drum.position.y = TOP + 1.3; const sky = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4e6').multiplyScalar(1.5), side: THREE.DoubleSide, fog: false })); sky.rotation.x = Math.PI / 2; sky.position.y = TOP + 2.6; scene.add(drum, sky);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 8.6, TOP, 64, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; varying float f; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(position,1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 u; varying float f; void main(){ gl_FragColor = vec4(vec3(1.,.93,.84) * pow(u.y, 1.6) * f * f * .07, 1.); }' })); shaft.position.y = TOP / 2; scene.add(shaft);

  // Polished floor. Phones get the same stone without the mirror pass.
  const floorFrag = (mirror: boolean) => /* glsl */ `
    varying vec3 vW; varying vec4 vUv; uniform vec3 color, air, wash; uniform vec2 at; ${mirror ? 'uniform sampler2D tDiffuse;' : ''} ${NOISE}
    void main(){
      vec2 p = vW.xz; float r = length(p); vec3 view = cameraPosition - vW; float dist = length(view), fres = pow(1. - clamp(view.y / dist, 0., 1.), 3.);
      float chip = smoothstep(.62, .8, noise(p * 9.)) * .16 + smoothstep(.7, .86, noise(p * 17. + 4.)) * .12; vec3 c = vec3(.155, .137, .122) * (.75 + .4 * fbm(p * .8)) + vec3(.2,.18,.16) * chip * exp(-dist * .05);
      c += vec3(1., .92, .82) * .15 * exp(-pow(r / 7.6, 4.)); c += wash * .2 * exp(-pow(length(p - at) / 5.6, 2.));
      float ring = min(abs(r - 9.), abs(r - 21.6)); c = mix(c, vec3(.36, .27, .17), smoothstep(.05, .03, ring) * .7);
      ${mirror ? `vec2 s = vUv.xy / vUv.w; vec3 m = vec3(0.); float k = .0016 + .0035 * noise(p * 5.); for (int i = 0; i < 9; i++) { float a = float(i) * 2.4, q = sqrt(float(i) / 9.); m += texture2D(tDiffuse, s + vec2(cos(a), sin(a) * 2.4) * q * k).rgb; } c += min(m / 9., vec3(1.6)) * (.16 + .62 * fres);` : 'c += wash * .10 * fres;'}
      c = mix(c, air, 1. - exp(-pow(dist * .0155, 2.))); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const floorVert = 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const floorU = { color: { value: new THREE.Color('#fff') }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, air: { value: air }, wash: { value: washNow }, at: { value: new THREE.Vector2() } }, floorGeo = new THREE.CircleGeometry(R + 3, 96);
  let floor: THREE.Mesh;
  if (compact) floor = new THREE.Mesh(floorGeo, new THREE.ShaderMaterial({ uniforms: floorU, vertexShader: floorVert, fragmentShader: floorFrag(false) }));
  else floor = new Reflector(floorGeo, { textureWidth: 1024, textureHeight: 640, clipBias: 0.002, multisample: 0, shader: { name: 'PolishedFloor', uniforms: floorU, vertexShader: floorVert, fragmentShader: floorFrag(true) } });
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const fu = (floor.material as THREE.ShaderMaterial).uniforms; fu.air.value = air; fu.wash.value = washNow;

  const rnd = seeded(8), dn = compact ? 120 : 260, dp = new Float32Array(dn * 3); for (let i = 0; i < dn; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 20; dp.set([Math.cos(a) * d, rnd() * 8, Math.sin(a) * d], i * 3); }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: '#fff0dc', size: 0.028, transparent: true, opacity: 0.45, depthWrite: false })); scene.add(dust);

  // --- Camera state: a turn (in bays), a pull-back, a dive and the opening descent.
  let active = opt.start, turn = opt.start, from = turn, to = turn, tt = 1, dur = 1, wide = 0, wideTo = 0, dive = 0, diveFrom = 0, diveTo = 0, dt0 = 1, diveDone: (() => void) | null = null, intro = opt.intro && !reduced ? 0 : 1;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 }; let drag: { x: number; y: number; turn: number; moved: boolean; id: number; v: number; last: number } | null = null, hover = -1;
  const mod = (i: number) => ((i % N) + N) % N;
  const settle = (target: number) => { from = turn; to = target; const d = Math.abs(to - from); if (reduced || d < 0.001) { turn = to; tt = 1; } else { tt = 0; dur = clamp(0.75 + d * 0.2, 0.75, 2.1); } const a = mod(Math.round(target)); if (a !== active) { active = a; opt.onActive(a); } };
  const goTo = (i: number) => { intro = 1; let d = mod(i) - mod(Math.round(to)); if (d > N / 2) d -= N; if (d < -N / 2) d += N; settle(Math.round(to) + d); };
  const step = (d: number) => { intro = 1; settle(Math.round(to) + d); };

  let portrait = false, stacked = false, fitted = 0;
  const size = () => { const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight); renderer.setSize(w, h, false); cam.aspect = w / h; portrait = cam.aspect < 0.85; stacked = w < 1100 || cam.aspect < 1.35; cam.fov = portrait ? 52 : 40;
    // Mid-size windows: the card sits centred below, so fit the panel and its name between the top bar and the card.
    fitted = 0;
    if (w <= 1100 && !portrait) {
      const free = Math.max(150, h - 410), viewH = (5.6 * h) / free, centre = 64 + free / 2 + (0.46 * h) / viewH;
      fitted = Math.max(3, R + 0.2 - viewH / 2 / Math.tan((cam.fov * Math.PI) / 360));
      cam.setViewOffset(w, h, 0, h / 2 - centre, w, h);
    } else if (stacked) cam.setViewOffset(w, h, 0, h * (portrait ? 0.17 : 0.13), w, h); else cam.setViewOffset(w, h, 0, h * 0.035, w, h); cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size();

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  const pick = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(v2, cam); const h = ray.intersectObjects(panels, false)[0]; return h && h.face ? (h.object.userData.i as number) : -1; };
  const down = (e: PointerEvent) => { if (e.button || diveTo) return; intro = 1; drag = { x: e.clientX, y: e.clientY, turn, moved: false, id: e.pointerId, v: 0, last: e.clientX }; };
  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(); ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.ty = 1 - ((e.clientY - r.top) / r.height) * 2;
    if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x; if (!drag.moved && Math.abs(dx) > 7) { drag.moved = true; canvas.setPointerCapture(drag.id); canvas.style.cursor = 'grabbing'; } if (drag.moved) { tt = 1; turn = drag.turn - (dx / r.width) * (portrait ? 1.15 : 2.1); drag.v = drag.v * 0.7 + (e.clientX - drag.last) * 0.3; } drag.last = e.clientX; }
    else if (e.pointerType === 'mouse' && !diveTo) { const h = pick(e); if (h !== hover) { hover = h; canvas.style.cursor = h >= 0 ? 'pointer' : 'grab'; } }
  };
  const up = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; canvas.style.cursor = 'grab'; if (d.moved) { const fling = Math.abs(d.v) > 2.5 ? -Math.sign(d.v) * 0.45 : 0; settle(Math.round(turn + fling)); } else { const h = pick(e); if (h >= 0) { if (h === active) opt.onEnter(h); else goTo(h); } } };
  const cancel = () => { if (drag) { drag = null; settle(Math.round(turn)); } };
  let wheelAcc = 0, wheelAt = 0;
  const wheel = (e: WheelEvent) => { if (e.ctrlKey || diveTo) return; e.preventDefault(); const now = performance.now(); if (now - wheelAt > 260) wheelAcc = 0; const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; wheelAcc += e.deltaMode ? d * 30 : d; wheelAt = now; if (Math.abs(wheelAcc) > 60 && (tt > 0.55 || tt === 1)) { step(Math.sign(wheelAcc)); wheelAcc = 0; } };
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); canvas.addEventListener('wheel', wheel, { passive: false });
  const lost = (e: Event) => { e.preventDefault(); opt.onFail(); }; canvas.addEventListener('webglcontextlost', lost);

  const target = new THREE.Color(), dark = new THREE.Color('#221e1b'), pos = new THREE.Vector3(), look = new THREE.Vector3();
  let last = performance.now(), T = 0, raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!running) return; if (!reduced) T += dt; const k = 1 - Math.exp(-dt * 4);
    if (tt < 1) { tt = Math.min(1, tt + dt / dur); turn = lerp(from, to, easeInOut(tt)); }
    if (intro < 1) intro = Math.min(1, intro + dt / 3.6);
    if (dt0 < 1) { dt0 = Math.min(1, dt0 + dt / 1.05); dive = lerp(diveFrom, diveTo, easeInOut(dt0)); if (dt0 === 1) { diveDone?.(); diveDone = null; } }
    wide = reduced ? wideTo : wide + (wideTo - wide) * (1 - Math.exp(-dt * 2.6));
    ptr.x += ((reduced ? 0 : ptr.tx) - ptr.x) * k; ptr.y += ((reduced ? 0 : ptr.ty) - ptr.y) * k;
    const open = 1 - easeOut(intro), a = (turn - open * 2.2) * STEP, sx = Math.sin(a), cz = -Math.cos(a), travel = tt < 1 ? Math.sin(tt * Math.PI) * Math.min(1, Math.abs(to - from) * 0.4) : 0;
    const near = fitted ? fitted : portrait ? 8.6 : stacked ? lerp(12.4, 9.6, clamp((1.35 - cam.aspect) / 0.5)) : 12.4, back = Math.max(wide, open);
    let d = lerp(near - travel * 1.6, portrait ? -9 : -11, back); const y = lerp(2.72 + ptr.y * 0.3, 4.4 + open * 3.6, back); const eye = R + 0.85; d = lerp(d, eye - 0.86 - PANEL_H / 2 / Math.tan((cam.fov * Math.PI) / 360) * 0.7, dive);
    const side = ptr.x * lerp(0.75, 1.4, back) * (1 - dive) + (reduced ? 0 : Math.sin(T * 0.25) * 0.06 * (1 - dive));
    pos.set(sx * d - cz * side, lerp(y, PANEL_Y, dive), cz * d + sx * side); look.set(sx * R, lerp(3.05 + open * 0.6, PANEL_Y, dive), cz * R); cam.position.copy(pos); cam.lookAt(look);
    const act = mod(Math.round(turn)); target.set(opt.concepts[act].wash); washNow.lerp(target, reduced ? 1 : 1 - Math.exp(-dt * 2.6)); air.copy(dark).lerp(washNow, 0.09); (scene.fog as THREE.FogExp2).color.copy(air); fu.at.value.set(sx * (R - 5), cz * (R - 5));
    bays.forEach((b, i) => { let off = Math.abs(mod(turn) - i); off = Math.min(off, N - off); b.g.visible = back > 0.02 || off < 4.2; const f = clamp(1 - off); b.u.focus.value = lerp(f, Math.max(f, 0.45), back); const lum = lerp(0.42, 1, Math.max(f, back * 0.75, hover === i ? 0.8 : 0)); b.pm.color.setScalar(b.isLoaded() ? lum : 0.05); b.mount.rotation.y = f * ptr.x * 0.05 * (1 - dive); b.mount.rotation.x = -f * ptr.y * 0.03 * (1 - dive); b.mount.position.z = -0.85 + f * 0.3 * (1 - dive); if (b.g.visible) { b.s.tick?.(T); b.s.group.rotation.y = -0.35 + Math.sin(T * 0.35 + i) * 0.35; } });
    dust.rotation.y = T * 0.006; renderer.render(scene, cam);
    document.documentElement.dataset.hall = tt === 1 && intro === 1 && bays.every((b) => b.isLoaded()) ? 'idle' : 'moving';
  };
  raf = requestAnimationFrame(loop);

  return {
    goTo, step,
    setWide: (w) => { if (w) intro = 1; wideTo = w ? 1 : 0; },
    setReduced: (r) => { reduced = r; if (r) { intro = 1; if (tt < 1) { turn = to; tt = 1; } } },
    setRunning: (r) => { running = r; last = performance.now(); },
    dive: () => new Promise<void>((res) => { intro = 1; wideTo = 0; hover = -1; if (tt < 1) { turn = to; tt = 1; } if (reduced) { diveTo = 1; res(); return; } diveFrom = dive; diveTo = 1; dt0 = 0; diveDone = res; }),
    surface: () => { diveDone = null; if (reduced) { dive = diveTo = 0; dt0 = 1; return; } diveFrom = dive = Math.max(dive, 0.999); diveTo = 0; dt0 = 0; },
    dispose: () => { disposed = true; cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('webglcontextlost', lost); scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); } } }); if (floor instanceof Reflector) floor.dispose(); env.dispose(); renderer.dispose(); },
  };
}
