import * as THREE from 'three';
import { NOISE, studioEnv, type SceneSetup } from '../../lib/scene';
import { box, cone, ellipsoid, sdfGeometry, smax, smin, tube, type Sdf } from '../../lib/sdf';
import { seeded } from '../../lib/math';

/** Called straight after each hero render so the glass card can copy the same pixels. */
export const mirror = { paint: (_: HTMLCanvasElement) => {} };

const forgeEnv = (r: THREE.WebGLRenderer) => studioEnv(r, [
  { pos: [-9, 5, 3], size: [1.8, 11], color: '#ff5a4d', power: 9 }, { pos: [9, 3, 2], size: [1.4, 12], color: '#ff8a5c', power: 7 }, { pos: [0, 11, 3], size: [6, 2], color: '#ffd9c4', power: 4 },
  { pos: [2, 3, 12], size: [2, 5], color: '#ffc7b0', power: 1.1 }, { pos: [-5, -8, 6], size: [9, 1.4], color: '#8c1d12', power: 5 },
], '#040202');

function smoke(tint: [number, number, number], density: number, center: [number, number]) {
  const u = { t: { value: 0 }, a: { value: 1.7 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float t, a; ${NOISE} void main(){ vec2 p = vec2((vUv.x - .5) * a, vUv.y - .5); vec2 q = p * 1.7 + vec2(t * .03, -t * .07);
      float n = fbm(q + 1.6 * vec2(fbm(q * 1.2 + t * .02), fbm(q * 1.1 - t * .03 + 4.))); n = smoothstep(.24, .74, n);
      float g = smoothstep(.95, .0, length((p - vec2(${center[0].toFixed(2)}, ${center[1].toFixed(2)})) * vec2(.85, 1.05)));
      vec3 c = vec3(${tint.map((v) => v.toFixed(3)).join(',')}) * (n * 1.25 + .16) * g; gl_FragColor = vec4(c, clamp(n * g * ${density.toFixed(2)}, 0., 1.)); 
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; return { m, u };
}
function embers(n: number, spread: [number, number, number]) {
  const r = seeded(33), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * spread[0]; p[i * 3 + 1] = r() * spread[1]; p[i * 3 + 2] = (r() - 0.5) * spread[2]; }
  const u = { t: { value: 0 }, h: { value: spread[1] } };
  return { u, m: new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float t, h; varying float a; void main(){ vec3 p = position; float s = .25 + fract(position.x * 7.3) * .5; p.y = mod(p.y + t * s, h) - h * .5; p.x += sin(t * s + position.z * 5.) * .22; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(8., (10. + 14. * fract(position.z * 9.1)) / -m.z); a = smoothstep(.5, .25, abs(p.y / h)) * (.5 + .5 * sin(t * 4. * s + position.x * 30.)); }',
    fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(1., .38, .2, smoothstep(.5, 0., length(gl_PointCoord - .5)) * a); }' })) };
}

/* ---- Closed war helmet, cast in obsidian ---- */
const form: Sdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, [0, 0.35, -0.04], [0.72, 0.8, 0.86]);
  d = smin(d, box(x, y, z, [0, -0.28, 0.02], [0.63, 0.72, 0.76], 0.42), 0.16);
  d = smin(d, box(x, y, z, [0, -0.62, 0.42], [0.36, 0.42, 0.48], 0.26), 0.2);      // cheeks reach forward
  d = smin(d, ellipsoid(x, y, z, [0, -0.86, -0.46], [0.62, 0.16, 0.5]), 0.2);        // flared neck guard
  return d;
};
/** Openings: two slanted eyes joined by a slit that runs to the chin. */
const opening: Sdf = (sx, y, z) => {
  const x = Math.abs(sx), ey = y - 0.02 - (x - 0.3) * 0.34;
  const eye = ellipsoid(x, ey, z, [0.29, 0, 0.8], [0.215, 0.098, 0.6]);
  const slit = box(x, y, z, [0, -0.8, 0.9], [0.055 + Math.max(0, -0.4 - y) * 0.16, 0.56, 0.6], 0.03), side = cone(x, y, z, [0.17, -0.02, 0.8], [0.075, -0.34, 0.9], 0.06, 0.05);
  return smin(smin(eye, side, 0.05), slit, 0.05);
};
const helmet: Sdf = (x, y, z) => { const o = form(x, y, z); return smax(smax(Math.max(o, -(o + 0.06)), -opening(x, y, z), 0.02), -1.0 - y, 0.02); };
const trim: Sdf = (x, y, z) => { const o = form(x, y, z), c = opening(x, y, z); return smax(smax(Math.abs(o) - 0.034, Math.min(c - 0.05, y + 0.95), 0.015), smax(-c - 0.004, -1.03 - y, 0.01), 0.015); };

export const setupHero: SceneSetup = ({ canvas, renderer, pointer, compact }) => {
  renderer.setClearColor('#000'); renderer.autoClear = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40), env = forgeEnv(renderer);
  const back = smoke([0.75, 0.10, 0.06], 1, [0.3, 0.06]), front = smoke([0.1, 0.014, 0.012], 0.62, [0.1, -0.52]);
  const bs = new THREE.Scene(), fs = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); bs.add(back.m); fs.add(front.m);
  const obsidian = new THREE.MeshPhysicalMaterial({ color: '#4a3f42', metalness: 1, roughness: 0.27, envMap: env, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
  const bronze = new THREE.MeshPhysicalMaterial({ color: '#a8623f', metalness: 1, roughness: 0.28, envMap: env });
  const g = new THREE.Group(); scene.add(g);
  g.add(new THREE.Mesh(sdfGeometry(helmet, [-0.95, -1.2, -1.25], [0.95, 1.3, 1.2], compact ? 72 : 100), obsidian), new THREE.Mesh(sdfGeometry(trim, [-0.95, -1.2, -1.25], [0.95, 0.4, 1.2], compact ? 80 : 116), bronze));
  const crown = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 14, 120, 3.55), bronze); crown.rotation.set(0, -Math.PI / 2, 0); crown.scale.set(0.9, 0.84, 0.9); crown.position.set(0, 0.35, -0.04); crown.rotateZ(-0.36); g.add(crown);
  // Plume: thousands of short bristles following the crown
  const r = seeded(4), N = compact ? 2600 : 5200, hair = new THREE.InstancedMesh(new THREE.ConeGeometry(0.0085, 1, 4), new THREE.MeshPhysicalMaterial({ color: '#8f0f12', roughness: 0.55, envMap: env, envMapIntensity: 0.9, sheen: 1, sheenColor: new THREE.Color('#ff5a4d') }), N), o = new THREE.Object3D(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  for (let i = 0; i < N; i++) { const a = -0.42 + r() * 3.35, len = 0.42 + Math.sin(Math.min(1, Math.max(0, (a + 0.42) / 3.35)) * Math.PI) * 0.2 + r() * 0.05, cz = Math.cos(a), sy = Math.sin(a); dir.set((r() - 0.5) * 0.22, sy, cz).normalize(); o.position.set((r() - 0.5) * 0.09 + dir.x * len * 0.5, 0.35 + sy * 0.9 + dir.y * len * 0.5, -0.04 + cz * 0.95 + dir.z * len * 0.5); o.quaternion.setFromUnitVectors(up, dir); o.scale.set(1, len, 1); o.updateMatrix(); hair.setMatrixAt(i, o.matrix); hair.setColorAt(i, col.setScalar(0.55 + r() * 0.75)); } g.add(hair);
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a4d').multiplyScalar(3) }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 8), eyeMat); e.scale.set(1.6, 0.26, 0.5); e.position.set(s * 0.27, 0.0, 0.58); e.rotation.z = s * 0.3; g.add(e); }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 24).scale(0.95, 1.5, 1).translate(0, -0.1, -0.02), new THREE.MeshBasicMaterial({ color: '#020101' })));
  const l1 = new THREE.PointLight('#ff3b2c', 34, 12), l2 = new THREE.PointLight('#ff9a6a', 13, 12), l3 = new THREE.DirectionalLight('#ffd8c4', 0.8); l1.position.set(-2.2, 1.2, -1.2); l2.position.set(2.4, 1.6, 1.6); l3.position.set(1, 3, 4); scene.add(l1, l2, l3);
  const em = embers(compact ? 90 : 170, [6, 4.5, 3]); scene.add(em.m);
  let shift = 0.55, portrait = false;
  return {
    resize(w, h) { cam.aspect = w / h; portrait = w / h < 0.9; shift = portrait ? 0 : 0.72; cam.updateProjectionMatrix(); back.u.a.value = front.u.a.value = w / h; },
    frame(t) {
      back.u.t.value = t; front.u.t.value = t + 20; em.u.t.value = t;
      g.rotation.set(0.06 - pointer.y * 0.08, 0.3 + pointer.x * 0.22 + Math.sin(t * 0.25) * 0.06, 0); g.position.y = Math.sin(t * 0.4) * 0.03; l1.intensity = 30 + Math.sin(t * 2.3) * 5 + Math.sin(t * 5.1) * 3;
      cam.position.set(-shift, 0.3, portrait ? 8.6 : 6.9); cam.lookAt(-shift, portrait ? -1.15 : 0.3, 0);
      renderer.clear(); renderer.render(bs, oc); renderer.render(scene, cam); renderer.render(fs, oc); mirror.paint(canvas);
    },
  };
};

/* ---- War-bull ---- */
const head: Sdf = (sx, y, z) => {
  const x = Math.abs(sx);
  let d = cone(x, y, z, [0, 0.42, 0.2], [0, -0.42, 0.98], 0.44, 0.25);
  d = smin(d, ellipsoid(x, y, z, [0, 0.6, 0.12], [0.46, 0.34, 0.4]), 0.2); d = smin(d, ellipsoid(x, y, z, [0, -0.52, 1.05], [0.32, 0.23, 0.24]), 0.12);
  d = smin(d, ellipsoid(x, y, z, [0.33, 0.33, 0.47], [0.13, 0.09, 0.15]), 0.09); d = smax(d, -ellipsoid(x, y, z, [0.35, 0.2, 0.62], [0.1, 0.065, 0.1]), 0.05);
  d = smax(d, -ellipsoid(x, y, z, [0.145, -0.47, 1.28], [0.07, 0.055, 0.09]), 0.05); d = smin(d, cone(x, y, z, [0.24, -0.22, 0.5], [0.13, -0.62, 0.78], 0.2, 0.13), 0.15);
  d = smin(d, ellipsoid(x, y, z, [0, -0.72, 0.98], [0.2, 0.09, 0.17]), 0.05); d = smin(d, cone(x, y, z, [0.42, 0.46, -0.02], [0.92, 0.3, -0.1], 0.11, 0.035), 0.08);
  return d;
};
const body: Sdf = (sx, y, z) => {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 0.05, -1.05], [1.02, 1.12, 1.0]); d = smin(d, ellipsoid(x, y, z, [0, 0.98, -1.05], [0.72, 0.5, 0.72]), 0.35); d = smin(d, cone(x, y, z, [0, 0.25, -0.1], [0, 0.35, -0.9], 0.5, 0.82), 0.25);
  d = smin(d, ellipsoid(x, y, z, [0.78, -0.12, -0.78], [0.42, 0.68, 0.5]), 0.18); d = smin(d, cone(x, y, z, [0.72, -0.7, -0.68], [0.66, -2.2, -0.5], 0.34, 0.2), 0.2); return d;
};
const plates: Sdf = (x, y, z) => { // segmented armour across neck and shoulders
  const b = body(x, y, z), band = Math.abs((((y * 1.0 + z * 0.55 + 10) / 0.27) % 1) - 0.5) * 0.27; return Math.max(Math.abs(b - 0.05 - band * 0.16) - 0.022, band - 0.121, -0.72 - y, 0.12 - Math.abs(x) * 0.2 - Math.max(0, y) * 0.3);
};
const chamfron: Sdf = (sx, y, z) => { const x = Math.abs(sx), h = head(sx, y, z), along = (0.6 - y) / 1.1, w = 0.3 - 0.13 * along; return smin(Math.max(Math.abs(h - 0.04) - 0.02, x - w, -0.3 - y, 0.25 - z * 0.6 - y * 0.35), Math.max(cone(x, y, z, [0, 0.72, 0.56], [0, -0.25, 1.07], 0.05, 0.03), -0.28 - y), 0.04); };

export const setupBull: SceneSetup = ({ renderer, pointer, compact }) => {
  renderer.setClearColor('#000'); renderer.autoClear = false; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 40), env = forgeEnv(renderer), k = compact ? 0.65 : 1;
  const back = smoke([0.42, 0.055, 0.034], 1, [0.2, 0.02]), front = smoke([0.17, 0.028, 0.022], 0.95, [0.15, -0.5]); const bs = new THREE.Scene(), fs = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); bs.add(back.m); fs.add(front.m);
  const hide = new THREE.MeshPhysicalMaterial({ color: '#0d0a0b', roughness: 0.48, metalness: 0.35, envMap: env, clearcoat: 0.5, clearcoatRoughness: 0.35 }), obs = new THREE.MeshPhysicalMaterial({ color: '#2a2224', metalness: 1, roughness: 0.22, envMap: env, clearcoat: 1, side: THREE.DoubleSide }), bronze = new THREE.MeshPhysicalMaterial({ color: '#9b5836', metalness: 1, roughness: 0.27, envMap: env, side: THREE.DoubleSide });
  const g = new THREE.Group(), hd = new THREE.Group(); scene.add(g); g.add(hd);
  hd.add(new THREE.Mesh(sdfGeometry(head, [-1.05, -0.95, -0.45], [1.05, 1.1, 1.45], 96 * k), hide), new THREE.Mesh(sdfGeometry(chamfron, [-0.45, -0.4, 0.1], [0.45, 1.1, 1.4], 84 * k), bronze));
  g.add(new THREE.Mesh(sdfGeometry(body, [-1.45, -2.3, -2.2], [1.45, 1.65, 0.6], 80 * k), hide), new THREE.Mesh(sdfGeometry(plates, [-1.5, -0.8, -2.2], [1.5, 1.75, 0.6], 118 * k), obs));
  const horn = (s: number): Sdf => tube([[s * 0.3, 0.78, 0.12, 0.16], [s * 0.72, 0.88, 0.08, 0.14], [s * 1.08, 1.1, 0.18, 0.1], [s * 1.2, 1.5, 0.42, 0.055], [s * 1.08, 1.8, 0.66, 0.012]], 0.08);
  const hornMat = new THREE.MeshPhysicalMaterial({ color: '#3a2c28', roughness: 0.25, metalness: 0.4, envMap: env, clearcoat: 1 });
  for (const s of [-1, 1]) { hd.add(new THREE.Mesh(sdfGeometry(horn(s), s > 0 ? [0.05, 0.5, -0.2] : [-1.45, 0.5, -0.2], s > 0 ? [1.45, 1.95, 0.85] : [-0.05, 1.95, 0.85], 60 * k), hornMat)); const cap = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.035, 12, 40), bronze); cap.position.set(s * 0.5, 0.83, 0.1); cap.rotation.y = Math.PI / 2; cap.rotation.x = -0.2; hd.add(cap); const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a4d').multiplyScalar(3.4) })); e.scale.set(1, 0.6, 0.8); e.position.set(s * 0.335, 0.21, 0.55); hd.add(e); }
  const nose = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 12, 40), bronze); nose.position.set(0, -0.66, 1.26); hd.add(nose);
  const l1 = new THREE.PointLight('#ff3322', 70, 14), l2 = new THREE.PointLight('#ff8a55', 40, 14), l3 = new THREE.PointLight('#ff5a4d', 9, 6), l4 = new THREE.DirectionalLight('#ffd0bd', 0.7); l1.position.set(-3, 2, -1.4); l2.position.set(3.2, 2.2, -0.4); l3.position.set(0, -1.6, 2.4); l4.position.set(1, 4, 5); scene.add(l1, l2, l3, l4);
  const em = embers(compact ? 120 : 260, [8, 5.5, 4]); scene.add(em.m); let portrait = false, far = 7.4;
  return {
    resize(w, h) { cam.aspect = w / h; portrait = w / h < 0.9; far = portrait ? Math.max(10.5, 5.6 / cam.aspect) : 7.4; cam.updateProjectionMatrix(); back.u.a.value = front.u.a.value = w / h; },
    frame(t) {
      back.u.t.value = t; front.u.t.value = t + 9; em.u.t.value = t; const br = Math.sin(t * 1.1);
      g.rotation.y = -0.4 + pointer.x * 0.12; hd.rotation.set(0.05 + br * 0.018 - pointer.y * 0.06, pointer.x * 0.16, Math.sin(t * 0.4) * 0.02); g.position.y = br * 0.015; l1.intensity = 62 + Math.sin(t * 2.7) * 10; l3.intensity = 8 + br * 3;
      cam.position.set(portrait ? 0 : -1.15, 0.1, far); cam.lookAt(portrait ? 0 : -1.15, portrait ? 0.1 : 0.28, 0);
      renderer.clear(); renderer.render(bs, oc); renderer.render(scene, cam); renderer.render(fs, oc);
    },
  };
};
