import * as THREE from 'three';
import { studioEnv } from '../../lib/scene';
import { seeded } from '../../lib/math';

const TAU = Math.PI * 2;
const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};

function gearShape(r: number, teeth: number, spokes: number, depth = 0.05) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, w = TAU / teeth;
    for (const [f, rr] of [[0, r - depth], [0.18, r - depth], [0.32, r], [0.62, r], [0.76, r - depth]] as const) {
      const x = Math.cos(a + w * f) * rr, y = Math.sin(a + w * f) * rr;
      if (i === 0 && f === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
  }
  const ro = r - depth - Math.max(0.045, r * 0.13), ri = r * 0.26, g = 0.055 / r;
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * TAU + g * 1.1, a1 = ((i + 1) / spokes) * TAU - g * 1.1, h = new THREE.Path();
    h.absarc(0, 0, ro, a0, a1, false); h.absarc(0, 0, ri, a1 - g * 1.6, a0 + g * 1.6, true); h.closePath(); s.holes.push(h);
  }
  const hub = new THREE.Path(); hub.absarc(0, 0, r * 0.07, 0, TAU, true); s.holes.push(hub);
  return s;
}

export function buildWatch(renderer: THREE.WebGLRenderer) {
  const env = studioEnv(renderer, [
    { pos: [-9, 7, 8], size: [4, 9], color: '#fff3df', power: 7 },
    { pos: [10, 3, 5], size: [1.6, 13], color: '#dfeaff', power: 6 },
    { pos: [0, 13, 1], size: [9, 3], color: '#ffffff', power: 4 },
    { pos: [-3, -9, 7], size: [12, 3], color: '#dfe6e2', power: 3 },
    { pos: [4, 4, 13], size: [1.1, 6], color: '#ffffff', power: 3 },
  ], '#1d2022');
  const M = (color: string, roughness: number, extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, envMap: env, ...extra });
  const brushMap = tex(512, 512, (x) => { x.fillStyle = '#888'; x.fillRect(0, 0, 512, 512); const r = seeded(3); for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.16})`; x.fillRect(0, r() * 512, 512, 1 + r() * 1.5); } }, false);
  brushMap.wrapS = brushMap.wrapT = THREE.RepeatWrapping;
  const steel = M('#c9ccd0', 0.3, { roughnessMap: brushMap }), polished = M('#e6e8ea', 0.07), dark = M('#26282b', 0.42), brass = M('#c9a227', 0.24), rose = M('#b98a55', 0.28), blued = M('#20418f', 0.2);
  const ruby = new THREE.MeshPhysicalMaterial({ color: '#b0123c', roughness: 0.05, envMap: env, clearcoat: 1, emissive: '#4a0014' });
  const watch = new THREE.Group();
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = watch) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const disc = (r: number, d: number) => { const g = new THREE.CylinderGeometry(r, r, d, 48); g.rotateX(Math.PI / 2); return g; };
  const lathe = (pts: [number, number][]) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 160); g.rotateX(Math.PI / 2); return g; };

  // Case, polished chamfer, bezel, crown, lugs
  put(lathe([[1.5, -0.42], [1.84, -0.4], [1.93, -0.3], [1.95, 0.1], [1.9, 0.2]]), steel);
  put(lathe([[1.9, 0.2], [1.8, 0.29], [1.66, 0.36]]), polished);
  put(lathe([[1.66, 0.36], [1.58, 0.35], [1.55, 0.27], [1.54, 0.05]]), M('#aeb2b6', 0.2));
  put(lathe([[0, -0.42], [1.5, -0.42]]), dark);
  const crown = new THREE.Group(); crown.position.set(2.06, 0, -0.1); watch.add(crown);
  const crownBody = new THREE.CylinderGeometry(0.2, 0.2, 0.24, 48); crownBody.rotateZ(Math.PI / 2); put(crownBody, polished, 0, 0, 0, crown);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; put(new THREE.BoxGeometry(0.2, 0.026, 0.026), steel, 0.01, Math.cos(a) * 0.205, Math.sin(a) * 0.205, crown); }
  const lug = new THREE.Shape(); lug.moveTo(-0.17, 0); lug.lineTo(0.19, 0); lug.lineTo(0.13, 0.6); lug.quadraticCurveTo(0.1, 0.72, 0, 0.72); lug.quadraticCurveTo(-0.12, 0.72, -0.12, 0.6); lug.closePath();
  const lugSteel = M('#8f9398', 0.3);
  const lugGeo = new THREE.ExtrudeGeometry(lug, { depth: 0.3, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 3 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const l = put(lugGeo, lugSteel, sx * 1.12, sy * 1.36, -0.36); l.scale.set(sx, sy, 1); l.rotation.x = -sy * 0.24; if (sx * sy < 0) (l.material as THREE.Material).side = THREE.DoubleSide; }

  // Green sunburst chapter ring
  const sun = tex(1024, 1024, (x) => {
    const g = x.createConicGradient(0.5, 512, 512); const stops = ['#0c3324', '#2f8e64', '#0b2f21', '#0e3b29', '#46a97c', '#0c3324', '#0a2c1f', '#2a8059', '#0c3324'];
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
    x.translate(512, 512); const r = seeded(9); for (let i = 0; i < 2600; i++) { x.rotate(r() * TAU); x.fillStyle = `rgba(${r() > 0.5 ? '190,255,220' : '0,12,6'},${r() * 0.1})`; x.fillRect(180, 0, 340, 0.8); }
    x.setTransform(1, 0, 0, 1, 0, 0); const v = x.createRadialGradient(512, 512, 330, 512, 512, 512); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,8,4,.62)'); x.fillStyle = v; x.fillRect(0, 0, 1024, 1024);
  });
  const ring = new THREE.Shape(); ring.absarc(0, 0, 1.55, 0, TAU, false); const hole = new THREE.Path(); hole.absarc(0, 0, 0.98, 0, TAU, true); ring.holes.push(hole);
  const ringGeo = new THREE.ExtrudeGeometry(ring, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 120 });
  const uv = ringGeo.attributes.uv, pos = ringGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3.12 + 0.5, pos.getY(i) / 3.12 + 0.5);
  const dialMat = new THREE.MeshPhysicalMaterial({ map: sun, metalness: 0.62, roughness: 0.34, envMap: env, envMapIntensity: 1.1, clearcoat: 1, clearcoatRoughness: 0.08 });
  put(ringGeo, dialMat, 0, 0, 0.04);
  const torus = (r: number, w: number, m: THREE.Material, z: number) => put(new THREE.TorusGeometry(r, w, 12, 160), m, 0, 0, z);
  torus(0.985, 0.016, polished, 0.085); torus(1.545, 0.012, polished, 0.09);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, major = i % 5 === 0, len = major ? (i % 15 === 0 ? 0.34 : 0.27) : 0.05, r = major ? 1.47 - len / 2 : 1.5;
    const m = put(new THREE.BoxGeometry(major ? 0.062 : 0.012, len, major ? 0.05 : 0.012), polished, Math.sin(a) * r, Math.cos(a) * r, major ? 0.115 : 0.09); m.rotation.z = -a;
    if (major) { const l = put(new THREE.BoxGeometry(0.026, len - 0.06, 0.012), new THREE.MeshStandardMaterial({ color: '#e9efe2', roughness: 0.8 }), Math.sin(a) * r, Math.cos(a) * r, 0.144); l.rotation.z = -a; }
  }

  // Movement: gear train, bridges, balance
  const gears: { o: THREE.Object3D; v: number }[] = [];
  const gear = (r: number, teeth: number, spokes: number, x: number, y: number, z: number, m: THREE.Material, v: number) => {
    const g = new THREE.ExtrudeGeometry(gearShape(r, teeth, spokes, r > 0.3 ? 0.045 : 0.035), { depth: 0.03, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 16 });
    gears.push({ o: put(g, m, x, y, z), v }); put(disc(0.03, 0.16), polished, x, y, z + 0.04); return g;
  };
  gear(0.56, 72, 5, 0.05, 0.46, -0.24, brass, 0.06); gear(0.44, 60, 5, -0.5, -0.02, -0.17, rose, -0.16); gear(0.34, 48, 4, -0.18, -0.5, -0.23, brass, 0.34); gear(0.27, 36, 4, 0.52, 0.06, -0.14, rose, -0.5); gear(0.2, 15, 3, 0.16, -0.18, -0.09, polished, 1.0); gear(0.16, 20, 3, -0.62, 0.52, -0.12, brass, -0.8);
  const bridge = (pts: [number, number][], w: number, z: number, m: THREE.Material) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), L: THREE.Vector2[] = [], R: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, p = curve.getPoint(t), d = curve.getTangent(t), ww = w * (0.72 + 0.5 * Math.pow(Math.abs(t - 0.5) * 2, 2)); L.push(new THREE.Vector2(p.x - d.y * ww, p.y + d.x * ww)); R.unshift(new THREE.Vector2(p.x + d.y * ww, p.y - d.x * ww)); }
    put(new THREE.ExtrudeGeometry(new THREE.Shape([...L, ...R]), { depth: 0.045, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3 }), m, 0, 0, z);
    for (const p of [pts[0], pts[pts.length - 1]]) { put(disc(0.05, 0.03), blued, p[0] * 0.95, p[1] * 0.95, z + 0.07); const s = put(new THREE.BoxGeometry(0.08, 0.012, 0.01), dark, p[0] * 0.95, p[1] * 0.95, z + 0.088); s.rotation.z = p[0] * 4; }
  };
  bridge([[-0.98, 0.3], [-0.52, 0.02], [0.05, 0.12], [0.5, 0.52], [0.72, 0.72]], 0.075, -0.05, steel);
  bridge([[-0.78, -0.66], [-0.3, -0.44], [0.12, -0.2], [0.55, 0.05], [1.0, 0.1]], 0.066, -0.05, steel);
  bridge([[-0.34, 0.95], [-0.1, 0.55], [0.05, 0.12]], 0.05, -0.035, dark);
  bridge([[0.12, -0.98], [0.34, -0.8], [0.52, -0.52]], 0.055, 0.02, polished);
  for (const [x, y] of [[-0.5, -0.02], [0.52, 0.06], [-0.18, -0.5], [0.05, 0.46], [0.52, -0.52], [0.16, -0.18]]) { put(disc(0.052, 0.02), brass, x, y, 0.02); put(disc(0.032, 0.03), ruby, x, y, 0.024); }
  const balance = new THREE.Group(); balance.position.set(0.52, -0.52, -0.09); watch.add(balance);
  put(new THREE.TorusGeometry(0.33, 0.024, 12, 72), brass, 0, 0, 0, balance); for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.64, 0.028, 0.02), brass, 0, 0, 0, balance).rotation.z = (i / 3) * Math.PI;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; put(new THREE.SphereGeometry(0.02, 12, 8), polished, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, balance); }
  const spiral = new THREE.CatmullRomCurve3(Array.from({ length: 150 }, (_, i) => { const a = (i / 149) * TAU * 5.5, r = 0.04 + (i / 149) * 0.17; return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0); }));
  const spring = put(new THREE.TubeGeometry(spiral, 420, 0.0045, 5), blued, 0, 0, 0.03, balance);
  // Perlage plate behind everything
  const plate = tex(512, 512, (x) => { x.fillStyle = '#1b1d1f'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 18; j++) for (let i = 0; i < 18; i++) { const cx = i * 30 + (j % 2) * 15, cy = j * 30, g = x.createConicGradient(1, cx, cy); ['#34373a', '#17191b', '#3c4043', '#151718', '#34373a'].forEach((c, k) => g.addColorStop(k / 4, c)); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 20, 0, TAU); x.fill(); } });
  put(new THREE.CircleGeometry(1.5, 96), new THREE.MeshPhysicalMaterial({ map: plate, metalness: 0.7, roughness: 0.42, envMap: env, envMapIntensity: 0.55 }), 0, 0, -0.36);

  // Hands
  const hand = (len: number, w: number, z: number, m: THREE.Material, lume = true) => {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-w, -0.2); s.lineTo(w, -0.2); s.lineTo(w * 1.15, len * 0.7); s.lineTo(0, len); s.lineTo(-w * 1.15, len * 0.7); s.closePath();
    if (lume) { const h = new THREE.Path(); h.moveTo(-w * 0.45, len * 0.24); h.lineTo(-w * 0.52, len * 0.7); h.lineTo(0, len * 0.84); h.lineTo(w * 0.52, len * 0.7); h.lineTo(w * 0.45, len * 0.24); h.closePath(); s.holes.push(h); }
    put(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.01, bevelSegments: 2 }), m, 0, 0, 0, g); g.position.z = z; watch.add(g); return g;
  };
  const hour = hand(0.88, 0.062, 0.16, polished), minute = hand(1.34, 0.05, 0.195, polished), second = new THREE.Group(); second.position.z = 0.235; watch.add(second);
  put(new THREE.BoxGeometry(0.013, 1.72, 0.01), brass, 0, 0.56, 0, second); put(disc(0.045, 0.012), brass, 0, -0.26, 0, second); put(disc(0.075, 0.05), polished, 0, 0, 0.19); put(disc(0.04, 0.03), brass, 0, 0, 0.25);

  // Leather strap: two ribbons that curl away behind the case
  const hide = tex(512, 512, (x) => { x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512); const r = seeded(21); for (let i = 0; i < 5200; i++) { const s = 2 + r() * 6; x.fillStyle = `rgba(${r() > 0.5 ? '210,210,210' : '30,30,30'},${0.05 + r() * 0.12})`; x.beginPath(); x.ellipse(r() * 512, r() * 512, s, s * 0.6, r() * 3, 0, TAU); x.fill(); } }, false); hide.wrapS = hide.wrapT = THREE.RepeatWrapping; hide.repeat.set(1.4, 3);
  const leather = new THREE.MeshPhysicalMaterial({ color: '#2a1a12', roughness: 0.62, bumpMap: hide, bumpScale: 2.4, envMap: env, envMapIntensity: 0.7, clearcoat: 0.22, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
  const thread = new THREE.MeshStandardMaterial({ color: '#b99a6b', roughness: 0.8 });
  for (const s of [1, -1]) {
    const pts = (s > 0 ? [[1.55, -0.2], [2.1, -0.16], [2.75, -0.42], [3.35, -1.05], [3.6, -2.0], [3.3, -2.9], [2.6, -3.3]] : [[1.55, -0.2], [2.1, -0.14], [2.8, -0.3], [3.5, -0.75], [4.0, -1.5], [4.05, -2.4], [3.5, -3.1]]) as [number, number][];
    const curve = new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(0, y * s, z))), N = 90, K = 14, v: number[] = [], id: number[] = [], uvs: number[] = [];
    const nrm = (t: number) => { const d = curve.getTangent(t); return new THREE.Vector3(0, -d.z * s, d.y * s); };
    for (let i = 0; i <= N; i++) { const t = i / N, c = curve.getPoint(t), n = nrm(t), w = 0.9 - t * 0.16;
      for (let j = 0; j <= K; j++) { const e = (j / K) * 2 - 1, pad = 0.085 * Math.pow(1 - Math.pow(Math.abs(e), 5), 0.5) * (1.25 - t * 0.6); v.push(e * w, c.y + n.y * pad, c.z + n.z * pad); uvs.push(e * 0.5 + 0.5, t * 2); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; if (s > 0) id.push(a, a + 1, b, a + 1, b + 1, b); else id.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(id); g.computeVertexNormals(); put(g, leather);
    for (let i = 3; i < 62; i++) { const t = i / 64, c = curve.getPointAt(t), n = nrm(t), d = curve.getTangentAt(t), w = 0.9 - t * 0.16; for (const e of [-1, 1]) { const o = put(new THREE.CapsuleGeometry(0.011, 0.045, 3, 6), thread, e * (w - 0.1), c.y + n.y * 0.088, c.z + n.z * 0.088); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); } }
  }
  // Crystal
  const glass = put(new THREE.SphereGeometry(4.2, 64, 16, 0, TAU, 0, Math.asin(1.6 / 4.2)), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.02, envMap: env, envMapIntensity: 1.5, clearcoat: 1, depthWrite: false }));
  glass.rotation.x = Math.PI / 2; glass.position.z = -3.52;

  return {
    watch, dialMat,
    tick(t: number, live: boolean) {
      const d = new Date(), s = live ? d.getSeconds() + Math.floor((d.getMilliseconds() / 1000) * 8) / 8 : 35, m = live ? d.getMinutes() + s / 60 : 9, h = live ? (d.getHours() % 12) + m / 60 : 10.15;
      second.rotation.z = -(s / 60) * TAU; minute.rotation.z = -(m / 60) * TAU; hour.rotation.z = -(h / 12) * TAU;
      const step = Math.floor(t * 8) / 8; for (const g of gears) g.o.rotation.z = step * g.v;
      const b = Math.sin(t * 25); balance.rotation.z = b * 2.1; spring.scale.setScalar(1 + b * 0.06);
    },
  };
}
