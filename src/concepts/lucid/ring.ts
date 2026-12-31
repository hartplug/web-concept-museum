import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { studioEnv } from '../../lib/scene';

/** Heart outline, width about 2, centred, point facing -y. */
function heart(n: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push(new THREE.Vector2(16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.2).multiplyScalar(1 / 16));
  }
  return pts;
}

/** Heart cut: table, star and kite facets, girdle, pavilion. Flat shaded, z is up. */
function gemGeometry() {
  const n = 32, base = heart(n), half = heart(n * 2).filter((_, i) => i % 2 === 1);
  const c = new THREE.Vector2(0, 0.05);
  const ring = (src: THREE.Vector2[], s: number, z: number) => src.map((p) => { const q = p.clone().sub(c).multiplyScalar(s).add(c); return new THREE.Vector3(q.x, q.y, z); });
  const table = ring(base, 0.56, 0.36), star = ring(half, 0.79, 0.26), girdle = ring(base, 1, 0.04), under = ring(base, 1, -0.02), pav = ring(half, 0.52, -0.42);
  const culet = new THREE.Vector3(0, -0.05, -0.78), top = new THREE.Vector3(c.x, c.y, 0.36);
  const v: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    v.push(top, table[j], table[i]);
    v.push(table[i], table[j], star[i]);
    v.push(table[i], star[i], girdle[i], star[i], girdle[j], girdle[i], table[j], girdle[j], star[i]);
    v.push(girdle[i], girdle[j], under[i], girdle[j], under[j], under[i]);
    v.push(under[i], under[j], pav[i]);
    v.push(pav[i], pav[j], culet, pav[i], under[j], pav[j]);
  }
  // The outline runs clockwise, so the winding above is reversed to face outward.
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < v.length; i += 3) out.push(v[i], v[i + 1], v[i + 2]);
  const g = new THREE.BufferGeometry().setFromPoints(out);
  g.computeVertexNormals();
  return g;
}

export type RingStyle = 'solitaire' | 'twin' | 'signet' | 'halo' | 'stack' | 'open';

export function jewelleryKit(renderer: THREE.WebGLRenderer) {
  // White studio with black flags: silver only reads on white if it has something dark to reflect.
  const env = studioEnv(renderer, [
    { pos: [0, 12, 4], size: [16, 10], color: '#ffffff', power: 2.2 },
    { pos: [-11, 2, 6], size: [5, 14], color: '#ffffff', power: 2.6 },
    { pos: [11, 4, 5], size: [6, 12], color: '#ffffff', power: 1.9 },
    { pos: [5.5, 1, 11], size: [2.2, 16], color: '#050506', power: 1 },
    { pos: [-5.5, -2, 11], size: [1.6, 15], color: '#08080a', power: 1 },
    { pos: [0, -11, 2], size: [18, 7], color: '#1d1d22', power: 1 },
    { pos: [0, 3, -12], size: [7, 7], color: '#26262c', power: 1 },
  ], '#cfcfd4');
  const silver = new THREE.MeshPhysicalMaterial({ color: '#f4f4f6', metalness: 1, roughness: 0.13, envMap: env, envMapIntensity: 1.05 });
  const gemGeo = gemGeometry();
  const inside = new THREE.MeshPhysicalMaterial({ color: '#ff3f86', metalness: 1, roughness: 0.05, envMap: env, envMapIntensity: 1.5, flatShading: true, side: THREE.BackSide, emissive: '#c30d4e', emissiveIntensity: 0.28 });
  const skin = new THREE.MeshPhysicalMaterial({ color: '#ff5c97', metalness: 0.1, roughness: 0.02, envMap: env, envMapIntensity: 1.7, flatShading: true, transparent: true, opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.01 });

  const bezelShape = (outer: number, innerS: number) => {
    const s = new THREE.Shape(heart(72).map((p) => p.multiplyScalar(outer)));
    s.holes.push(new THREE.Path(heart(72).map((p) => p.multiplyScalar(innerS)).reverse()));
    return s;
  };
  const bezelGeo = toCreasedNormals(new THREE.ExtrudeGeometry(bezelShape(1.13, 0.975), { depth: 0.34, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 4 }), 0.7);
  bezelGeo.translate(0, 0, -0.3);
  const cupGeo = toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape(heart(72).map((p) => p.multiplyScalar(0.98))), { depth: 0.1, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.5, bevelSegments: 8 }), 0.7);
  cupGeo.translate(0, 0, -0.95);

  const stone = (s: number, bezel = true) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(gemGeo, inside), b = new THREE.Mesh(gemGeo, skin);
    a.renderOrder = 1; b.renderOrder = 2;
    g.add(a, b);
    if (bezel) g.add(new THREE.Mesh(bezelGeo, silver), new THREE.Mesh(cupGeo, silver));
    g.scale.setScalar(s);
    return g;
  };
  /** Band whose section swells toward the top, where the stone sits. */
  const band = (R: number, w: number, h: number, swell: number, gap = 0) => {
    const N = 160, M = 28, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = gap + (i / N) * (Math.PI * 2 - gap * 2) + Math.PI / 2;
      const top = Math.pow(Math.max(0, Math.sin(a)), 3);
      const ww = w * (1 + swell * top), hh = h * (1 + swell * 0.35 * top);
      for (let j = 0; j <= M; j++) {
        const b = (j / M) * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
        const u = Math.sign(cb) * Math.pow(Math.abs(cb), 0.8) * hh, v = Math.sign(sb) * Math.pow(Math.abs(sb), 0.75) * ww;
        pos.push(Math.cos(a) * (R + u), Math.sin(a) * (R + u), v);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = silver.clone(); m.side = THREE.DoubleSide;
    return new THREE.Mesh(g, m);
  };
  const seat = (s: number, angle: number, R: number, lift: number, bezel = true, twist = 0) => {
    const holder = new THREE.Group(), st = stone(s, bezel);
    st.rotation.set(-Math.PI / 2, 0, twist);
    holder.position.set(Math.sin(angle) * (R + lift), Math.cos(angle) * (R + lift), 0);
    holder.rotation.z = -angle;
    holder.add(st);
    return holder;
  };

  const make = (style: RingStyle) => {
    const g = new THREE.Group();
    if (style === 'solitaire') g.add(band(1, 0.13, 0.085, 1.5), seat(0.46, 0, 1, 0.38));
    if (style === 'twin') g.add(band(1, 0.1, 0.075, 1.2), seat(0.3, -0.33, 1, 0.24, true, 0.35), seat(0.3, 0.33, 1, 0.24, true, -0.35));
    if (style === 'signet') g.add(band(0.98, 0.24, 0.1, 1.5), seat(0.36, 0, 1, 0.24));
    if (style === 'halo') { g.add(band(1, 0.11, 0.075, 0.25)); for (let i = -3; i <= 3; i++) g.add(seat(i === 0 ? 0.24 : 0.17, i * 0.4, 1, 0.13)); }
    if (style === 'stack') { for (const z of [-0.23, 0, 0.23]) { const b = band(1, 0.075, 0.07, 0.1); b.position.z = z; g.add(b); } g.add(seat(0.34, 0, 1, 0.3)); }
    if (style === 'open') g.add(band(1, 0.13, 0.09, 0.6, 0.3), seat(0.27, 0.4, 1, 0.1, true, -0.4), seat(0.27, -0.4, 1, 0.1, true, 0.4));
    return g;
  };
  return { make, env, silver };
}

/** Soft contact shadow, painted once. */
export function softShadow(w: number, h: number, opacity: number) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d')!; x.setTransform(1, 0, 0, 0.5, 0, 0);
  const g = x.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, `rgba(40,32,40,${opacity})`); g.addColorStop(0.35, `rgba(60,50,60,${opacity * 0.42})`); g.addColorStop(1, 'rgba(80,70,80,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

export const STYLES: RingStyle[] = ['solitaire', 'twin', 'signet', 'halo', 'stack', 'open'];

/** Used by `npm run capture` to save cut-outs of each ring with real alpha. */
export function bakeRings() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(720, 720); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const kit = jewelleryKit(renderer), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30), out: Record<string, string> = {};
  STYLES.forEach((s, i) => {
    const scene = new THREE.Scene(), ring = kit.make(s);
    ring.rotation.set(0.72, -0.5 + (i % 2) * 0.95, 0.04); ring.position.y = -0.12;
    scene.add(ring); cam.position.set(0, 0.2, 7.4); cam.lookAt(0, 0.05, 0);
    renderer.render(scene, cam);
    out[`ring${i + 1}.png`] = renderer.domElement.toDataURL('image/png');
  });
  renderer.dispose();
  return out;
}
