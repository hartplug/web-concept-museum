import * as THREE from 'three';
import type { SceneSetup } from '../../lib/scene';
import { easeInOut, seeded } from '../../lib/math';

export const SHAPES = ['Sphere', 'Diamond', 'Helix', 'Torus knot', 'Wave'] as const;
export const HOLD = 5;
const MORPH = 1.9;

/** Shared between the React overlay and the render loop. */
export const morph = { index: 0, clock: 0, jump: -1, onChange: (_: number) => {} };

const rand = seeded(7);

/** Area-weighted random points on a mesh surface. */
function sampleSurface(geometry: THREE.BufferGeometry, count: number, out: Float32Array, offset = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.attributes.position;
  const tri = p.count / 3;
  const cum = new Float32Array(tri);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < tri; i++) {
    a.fromBufferAttribute(p, i * 3); b.fromBufferAttribute(p, i * 3 + 1); c.fromBufferAttribute(p, i * 3 + 2);
    total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2;
    cum[i] = total;
  }
  for (let i = 0; i < count; i++) {
    const r = rand() * total;
    let lo = 0, hi = tri - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    a.fromBufferAttribute(p, lo * 3); b.fromBufferAttribute(p, lo * 3 + 1); c.fromBufferAttribute(p, lo * 3 + 2);
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v, k = (offset + i) * 3;
    out[k] = a.x * w + b.x * u + c.x * v;
    out[k + 1] = a.y * w + b.y * u + c.y * v;
    out[k + 2] = a.z * w + b.z * u + c.z * v;
  }
}

function buildShapes(n: number) {
  const make = () => new Float32Array(n * 3);
  const sphere = make(); sampleSurface(new THREE.IcosahedronGeometry(1.25, 4), n, sphere);
  const diamond = make();
  const top = new THREE.ConeGeometry(1.35, 0.85, 9); top.translate(0, 0.85, 0);
  const bottom = new THREE.ConeGeometry(1.35, 1.95, 9); bottom.rotateX(Math.PI); bottom.translate(0, -0.55, 0);
  const cut = Math.round(n * 0.4);
  sampleSurface(top, cut, diamond); sampleSurface(bottom, n - cut, diamond, cut);
  const helix = make();
  for (let i = 0; i < n; i++) {
    const t = rand() * 2 - 1, ang = t * Math.PI * 2.6, j = i * 3, f = () => (rand() - 0.5) * 0.13;
    if (i % 5 === 0) {
      const s = Math.round(t * 12) / 12, an = s * Math.PI * 2.6, m = rand() * 2 - 1;
      helix[j] = Math.cos(an) * 0.78 * m + f() * 0.3; helix[j + 1] = s * 1.6 + f() * 0.3; helix[j + 2] = Math.sin(an) * 0.78 * m + f() * 0.3;
    } else {
      const o = i % 2 ? Math.PI : 0;
      helix[j] = Math.cos(ang + o) * 0.78 + f(); helix[j + 1] = t * 1.6 + f(); helix[j + 2] = Math.sin(ang + o) * 0.78 + f();
    }
  }
  const knot = make(); sampleSurface(new THREE.TorusKnotGeometry(0.85, 0.28, 240, 24, 2, 3), n, knot);
  const wave = make();
  const plane = new THREE.PlaneGeometry(3.4, 2.2, 80, 60);
  const pp = plane.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) * 1.6) * 0.4 + Math.cos(pp.getY(i) * 2.2) * 0.25);
  plane.rotateX(-Math.PI / 6 - 0.55);
  sampleSurface(plane, n, wave);
  return [sphere, diamond, helix, knot, wave];
}

export const setupVela: SceneSetup = ({ renderer, pointer, reduced, compact }) => {
  const n = compact ? 12000 : 22000;
  const shapes = buildShapes(n);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 30);
  camera.position.z = 5;

  const positions = new Float32Array(shapes[0]);
  const colors = new Float32Array(n * 3), sizes = new Float32Array(n), rnd = new Float32Array(n);
  const cream = new THREE.Color('#f0d9b5'), gold = new THREE.Color('#c4a482'), blue = new THREE.Color('#7eb8e0'), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = i / n;
    if (r < 0.5) c.lerpColors(cream, gold, r * 2); else c.lerpColors(gold, blue, (r - 0.5) * 2);
    c.toArray(colors, i * 3);
    sizes[i] = 0.018 + rand() * 0.02;
    rnd[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aRandom', new THREE.BufferAttribute(rnd, 1));
  const uniforms = {
    uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() }, uMorph: { value: 0 },
    uMouse3D: { value: new THREE.Vector3(9, 9, 0) }, uMouseActive: { value: 0 }, uScale: { value: 1 }, uDist: { value: 5 },
  };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: /* glsl */ `
      uniform float uTime, uPixelRatio, uMorph, uMouseActive, uScale, uDist; uniform vec3 uMouse3D;
      attribute float aSize, aRandom; varying vec3 vColor; varying float vDepth;
      void main(){
        vec3 pos = position;
        pos += normalize(pos) * sin(uTime * .5 + aRandom * 6.28) * .018;
        pos += normalize(pos) * sin(uMorph * 3.14159) * .28 * aRandom;
        vec3 toP = pos - uMouse3D;
        float infl = 1. - smoothstep(0., 1.4, length(toP.xy));
        infl = infl * infl * uMouseActive;
        if (infl > .001) {
          vec3 pushDir = normalize(toP);
          pos += pushDir * infl * .3;
          float angle = infl * .25 * (1. + sin(uTime * 2. + aRandom) * .3) * 3.;
          vec2 rad = pos.xy - uMouse3D.xy;
          pos.xy = uMouse3D.xy + vec2(rad.x*cos(angle) - rad.y*sin(angle), rad.x*sin(angle) + rad.y*cos(angle));
          pos.z += sin(uTime * 1.4 + aRandom * 3.14) * infl * .15;
          pos += pushDir * sin(uTime * 4. + aRandom * 18.) * .02 * infl;
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * uScale * 700. / -mv.z * .5;
        vColor = color; vDepth = smoothstep(uDist + 1.4, uDist - 1.2, -mv.z);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vDepth;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        float a = smoothstep(.5, .08, d);
        gl_FragColor = vec4(vColor * 1.35, a * mix(.4, 1., vDepth));
      }`,
  }));
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  let current = 0, target = 0, start = -1, src = shapes[0];
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), frozen = new Float32Array(n * 3);

  const begin = (i: number, now: number) => {
    if (start >= 0) { frozen.set(positions); src = frozen; } else src = shapes[current];
    target = i; start = now; morph.index = i; morph.clock = 0; morph.onChange(i);
  };
  let clock = 0;
  return {
    resize(w, h) {
      camera.aspect = w / h;
      camera.position.z = w < 768 ? 6.6 : 5;
      camera.updateProjectionMatrix();
      group.position.set(w < 768 ? 0 : 0.95, w < 768 ? 1.05 : 0, 0);
      uniforms.uScale.value = h / 800; uniforms.uDist.value = camera.position.z;
    },
    frame(t, dt) {
      clock += dt;
      if (morph.jump >= 0) { begin(morph.jump, clock); morph.jump = -1; }
      else if (!reduced) { morph.clock += dt; if (morph.clock >= HOLD) begin((target + 1) % 5, clock); }
      if (start >= 0) {
        const raw = Math.min((clock - start) / (reduced ? 0.001 : MORPH), 1), e = easeInOut(raw), dst = shapes[target];
        for (let i = 0; i < positions.length; i++) positions[i] = src[i] + (dst[i] - src[i]) * e;
        posAttr.needsUpdate = true;
        uniforms.uMorph.value = raw;
        if (raw >= 1) { start = -1; current = target; uniforms.uMorph.value = 0; }
      }
      group.rotation.y = t * 0.12;
      group.rotation.x = Math.sin(t * 0.2) * 0.08;
      group.updateMatrixWorld();
      camera.updateMatrixWorld();
      ray.setFromCamera(ndc.set(pointer.x, pointer.y), camera);
      if (ray.ray.intersectPlane(plane, hit)) uniforms.uMouse3D.value.copy(hit.applyMatrix4(inv.copy(points.matrixWorld).invert()));
      uniforms.uMouseActive.value = pointer.active;
      uniforms.uTime.value = t;
      renderer.render(scene, camera);
    },
    dispose() { geo.dispose(); points.material.dispose(); },
  };
};
