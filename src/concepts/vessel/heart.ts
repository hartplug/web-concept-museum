import * as THREE from 'three';
import { cone, ellipsoid, sdfGeometry, smax, smin, tube, type Sdf } from '../../lib/sdf';

type P4 = [number, number, number, number];
const aorta: P4[] = [[-0.06, 0.35, 0.08, 0.22], [-0.2, 0.85, 0.16, 0.235], [-0.14, 1.28, 0.06, 0.225], [0.1, 1.48, -0.08, 0.21], [0.34, 1.36, -0.26, 0.195], [0.44, 1.0, -0.42, 0.18], [0.44, 0.55, -0.5, 0.165]];
const pulmonary: P4[] = [[0.02, 0.3, 0.42, 0.22], [0.14, 0.72, 0.4, 0.21], [0.3, 1.0, 0.16, 0.19], [0.62, 1.06, -0.04, 0.14], [0.98, 1.02, -0.14, 0.12]];
const branches: P4[][] = [[[-0.14, 1.4, 0.05, 0.1], [-0.27, 1.98, 0.05, 0.088]], [[0.05, 1.5, -0.04, 0.085], [0.03, 2.02, -0.06, 0.075]], [[0.26, 1.42, -0.18, 0.085], [0.38, 1.94, -0.2, 0.075]]];
const svc: P4[] = [[-0.58, 0.5, -0.02, 0.18], [-0.56, 1.0, -0.04, 0.165], [-0.53, 1.66, -0.06, 0.155]];
const ivc: P4[] = [[-0.5, -0.05, -0.18, 0.18], [-0.52, -0.92, -0.22, 0.16]];
const veins: P4[][] = [[[0.55, 0.55, -0.35, 0.1], [1.02, 0.66, -0.44, 0.085]], [[0.55, 0.4, -0.38, 0.1], [1.02, 0.4, -0.5, 0.08]], [[-0.5, 0.5, -0.4, 0.1], [-1.0, 0.62, -0.4, 0.08]], [[-0.5, 0.36, -0.42, 0.1], [-1.0, 0.34, -0.45, 0.08]]];

const muscle: Sdf = (x, y, z) => {
  let d = cone(x, y, z, [0.1, 0.08, -0.02], [0.44, -1.12, 0.14], 0.66, 0.15);            // left ventricle to apex
  d = smin(d, cone(x, y, z, [-0.26, 0.02, 0.26], [0.2, -0.82, 0.28], 0.5, 0.2), 0.16);    // right ventricle
  d = smin(d, ellipsoid(x, y, z, [-0.6, 0.38, 0.02], [0.36, 0.44, 0.38]), 0.12);          // right atrium
  d = smin(d, ellipsoid(x, y, z, [0.3, 0.52, -0.32], [0.5, 0.32, 0.32]), 0.14);           // left atrium
  d = smin(d, ellipsoid(x, y, z, [-0.36, 0.6, 0.34], [0.24, 0.14, 0.14]), 0.07);          // auricles
  d = smin(d, ellipsoid(x, y, z, [0.5, 0.5, 0.2], [0.2, 0.13, 0.16]), 0.07);
  return d + 0.012 * Math.sin(x * 9 + y * 5) * Math.sin(y * 8 - z * 6) * Math.sin(z * 9 + x * 3);
};
const hollow = (pts: P4[], end: 'last' | 'both' = 'last'): P4[] => {
  // Lumen cut into the open end so every severed vessel shows a wall.
  const a = pts[pts.length - 1], b = pts[pts.length - 2], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const u = [(a[0] - b[0]) / l, (a[1] - b[1]) / l, (a[2] - b[2]) / l]; void end;
  return [[a[0] - u[0] * 0.12, a[1] - u[1] * 0.12, a[2] - u[2] * 0.12, a[3] * 0.62], [a[0] + u[0] * 0.3, a[1] + u[1] * 0.3, a[2] + u[2] * 0.3, a[3] * 0.62]];
};
const open = [svc, ivc, pulmonary, ...branches, ...veins];
const outer = [aorta, pulmonary, ...branches, svc, ivc, ...veins].map((t) => tube(t, 0.05));
const lumens = open.map((t) => tube(hollow(t), 0.02));
const caps = open.map((t) => { const a = t[t.length - 1], b = t[t.length - 2], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); return { p: a, n: [(a[0] - b[0]) / l, (a[1] - b[1]) / l, (a[2] - b[2]) / l], r: a[3] }; });
const vessels: Sdf = (x, y, z) => {
  let d = 1e9;
  for (const o of outer) d = smin(d, o(x, y, z), 0.05);
  for (const c of caps) { // flat cut at each open end
    const dx = x - c.p[0], dy = y - c.p[1], dz = z - c.p[2], h = dx * c.n[0] + dy * c.n[1] + dz * c.n[2];
    if (h > -0.05 && Math.hypot(dx, dy, dz) < c.r * 2.4) d = smax(d, h, 0.02);
  }
  for (const l of lumens) d = smax(d, -l(x, y, z), 0.025);
  return d;
};

/** Slide a rough guide point onto the muscle surface. */
const project = (p: [number, number, number], lift = 0): THREE.Vector3 => {
  const v = new THREE.Vector3(...p), e = 0.01;
  for (let i = 0; i < 10; i++) {
    const d = muscle(v.x, v.y, v.z) - lift;
    const n = new THREE.Vector3(muscle(v.x + e, v.y, v.z) - muscle(v.x - e, v.y, v.z), muscle(v.x, v.y + e, v.z) - muscle(v.x, v.y - e, v.z), muscle(v.x, v.y, v.z + e) - muscle(v.x, v.y, v.z - e)).normalize();
    v.addScaledVector(n, -d * 0.9);
  }
  return v;
};

export function buildHeart(cells: number, env: THREE.Texture) {
  const f: Sdf = (x, y, z) => smin(muscle(x, y, z), vessels(x, y, z), 0.07);
  const geo = sdfGeometry(f, [-1.25, -1.45, -0.95], [1.25, 2.15, 1.0], cells);
  const p = geo.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  const red = new THREE.Color('#6e1019'), deep = new THREE.Color('#3b070e'), pale = new THREE.Color('#c08a78'), blue = new THREE.Color('#5d3a4a'), fat = new THREE.Color('#c79a62');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = muscle(x, y, z), v = vessels(x, y, z);
    const w = THREE.MathUtils.smoothstep(m - v, -0.05, 0.08), venous = Math.min(outer[outer.length - 6](x, y, z), outer[outer.length - 5](x, y, z)) < 0.03;
    const fibre = 0.5 + 0.5 * Math.sin((x * 0.8 + y * 0.6 - z * 0.3) * 58 + Math.sin(y * 9) * 2);
    c.copy(red).lerp(deep, 0.25 + 0.35 * fibre).lerp(venous ? blue : pale, w);
    // Fat gathers in the groove between atria and ventricles.
    const groove = Math.exp(-(((y - 0.16 - x * 0.12) / 0.07) ** 2)) * (1 - w) * (0.5 + 0.5 * Math.sin(x * 21 + z * 17)); c.lerp(fat, groove * 0.6);
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.85, clearcoatRoughness: 0.22, envMap: env, envMapIntensity: 0.9, sheen: 0.5, sheenColor: new THREE.Color('#ff5a5a'), emissive: '#ff1230', emissiveIntensity: 0.02 });
  group.add(new THREE.Mesh(geo, mat));
  // Coronary vessels, laid on the surface
  const lines: { pts: [number, number, number][]; r: number; vein?: boolean }[] = [
    { pts: [[0.12, 0.3, 0.7], [0.18, 0.0, 0.8], [0.24, -0.35, 0.8], [0.32, -0.7, 0.6], [0.44, -1.1, 0.4]], r: 0.034 },
    { pts: [[0.2, -0.05, 0.8], [0.42, -0.25, 0.7], [0.6, -0.5, 0.5]], r: 0.022 }, { pts: [[0.25, -0.4, 0.8], [0.46, -0.62, 0.6], [0.56, -0.82, 0.4]], r: 0.017 },
    { pts: [[0.22, -0.25, 0.8], [0.05, -0.4, 0.8], [-0.1, -0.52, 0.8]], r: 0.017 }, { pts: [[-0.2, 0.3, 0.7], [-0.45, 0.12, 0.7], [-0.66, -0.05, 0.4], [-0.62, -0.3, 0.2]], r: 0.03 },
    { pts: [[-0.5, 0.05, 0.6], [-0.4, -0.2, 0.7], [-0.2, -0.45, 0.8], [-0.02, -0.72, 0.7]], r: 0.022 }, { pts: [[-0.34, -0.28, 0.8], [-0.38, -0.44, 0.7], [-0.3, -0.62, 0.6]], r: 0.013 },
    { pts: [[0.06, 0.28, 0.8], [0.1, -0.05, 0.9], [0.17, -0.42, 0.9], [0.26, -0.8, 0.7]], r: 0.026, vein: true }, { pts: [[0.55, 0.18, 0.4], [0.68, -0.1, 0.3], [0.66, -0.4, 0.3], [0.58, -0.7, 0.3]], r: 0.024, vein: true },
    { pts: [[0.13, -0.2, 0.9], [-0.08, -0.22, 0.9], [-0.24, -0.1, 0.9]], r: 0.014, vein: true },
  ];
  const art = new THREE.MeshPhysicalMaterial({ color: '#b5463c', roughness: 0.3, clearcoat: 1, envMap: env }), ven = new THREE.MeshPhysicalMaterial({ color: '#43304a', roughness: 0.3, clearcoat: 1, envMap: env });
  for (const l of lines) {
    const curve = new THREE.CatmullRomCurve3(l.pts.map((q) => project(q, l.r * 0.35))), pts = curve.getPoints(26).map((q) => project([q.x, q.y, q.z], l.r * 0.35));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, l.r, 8), a = g.attributes.position, center = new THREE.Vector3();
    for (let i = 0; i <= 70; i++) { center.set(0, 0, 0); for (let j = 0; j < 8; j++) center.add(new THREE.Vector3().fromBufferAttribute(a, i * 9 + j)); center.multiplyScalar(1 / 8); const k = 1 - (i / 70) * 0.62; for (let j = 0; j <= 8; j++) { const q = new THREE.Vector3().fromBufferAttribute(a, i * 9 + j).sub(center).multiplyScalar(k).add(center); a.setXYZ(i * 9 + j, q.x, q.y, q.z); } }
    group.add(new THREE.Mesh(g, l.vein ? ven : art));
  }
  return { group, mat };
}

/** Lub-dub: two soft peaks per cycle at 54 beats a minute. */
export function beatAt(t: number) {
  const x = ((t * 54) / 60) % 1, g = (c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
  return g(0.12, 0.05) + 0.55 * g(0.34, 0.06);
}
