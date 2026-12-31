import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import '@fontsource/anton';
import '@fontsource-variable/geist-mono';
import '@fontsource-variable/inter';
import './style.css';
import { asset, reducedMotion } from '../../lib/env';
import { Scene, studioEnv, type SceneSetup } from '../../lib/scene';
import { scrollToId, useFrame, useReveal } from '../../lib/scroll';
import { clamp } from '../../lib/math';
import { beatAt, buildHeart } from './heart';

const setup: SceneSetup = ({ renderer, pointer, compact }) => {
  renderer.setClearColor('#060608'); renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const env = studioEnv(renderer, [{ pos: [0, 10, 1], size: [5, 5], color: '#fff4ea', power: 9 }, { pos: [-9, 2, 5], size: [1.6, 11], color: '#dfe9ff', power: 5 }, { pos: [9, 1, 3], size: [1, 12], color: '#ff4a5c', power: 5 }, { pos: [3, -9, 4], size: [6, 1], color: '#ff2540', power: 1.6 }], '#040405');
  const { group: heart, mat } = buildHeart(compact ? 84 : 128, env);
  const spec = new THREE.Group(); spec.add(heart); heart.scale.setScalar(0.94); heart.position.y = -0.32; heart.rotation.y = -0.22; scene.add(spec);
  const top = new THREE.SpotLight('#fff1e2', 95, 14, 0.5, 0.7); top.position.set(0.3, 5.6, 1.5); scene.add(top, top.target);
  const rim = new THREE.PointLight('#ff2540', 26, 9); rim.position.set(-1.6, 0.2, -1.7); const rim2 = new THREE.PointLight('#ff3a50', 9, 8); rim2.position.set(1.9, -0.8, -1.1); const fill = new THREE.PointLight('#cfdcff', 7, 12); fill.position.set(-2.4, 1.6, 4); scene.add(rim, rim2, fill);

  // Vitrine: steel edges, faint panes, lit plinth
  const W = 1.72, H = 2.35, box = new THREE.Group(); scene.add(box);
  const steel = new THREE.MeshPhysicalMaterial({ color: '#8d9096', metalness: 1, roughness: 0.28, envMap: env });
  const bar = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), steel); m.position.set(x, y, z); box.add(m); };
  const T = 0.028; for (const x of [-W, W]) for (const z of [-W, W]) bar(x, 0, z, T, H * 2, T);
  for (const y of [-H, H]) for (const s of [-W, W]) { bar(0, y, s, W * 2, T, T); bar(s, y, 0, T, T, W * 2); }
  const pane = new THREE.MeshPhysicalMaterial({ color: '#dfe8f5', transparent: true, opacity: 0.05, roughness: 0.02, envMap: env, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z, r] of [[0, W, 0], [0, -W, 0], [W, 0, Math.PI / 2], [-W, 0, Math.PI / 2]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), pane); m.position.set(x, 0, z); m.rotation.y = r; box.add(m); }
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.24, 3, W * 2 + 0.24), new THREE.MeshPhysicalMaterial({ color: '#101114', roughness: 0.5, envMap: env, envMapIntensity: 0.4 })); plinth.position.y = -H - 1.52; box.add(plinth);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.1, W * 2 - 0.1), new THREE.MeshStandardMaterial({ color: '#2a2628', roughness: 0.9 })); bed.rotation.x = -Math.PI / 2; bed.position.y = -H + 0.02; box.add(bed);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2e6').multiplyScalar(1.6), side: THREE.DoubleSide })); lamp.rotation.x = Math.PI / 2; lamp.position.y = H - 0.04; box.add(lamp);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.3, 12), new THREE.MeshPhysicalMaterial({ color: '#a98a5a', metalness: 1, roughness: 0.3, envMap: env })); rod.position.set(0.25, -H + 0.6, -0.1); box.add(rod);

  // Glow and light shaft, drawn as soft sprites
  const blob = (color: string, inner: number) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, g = x.createRadialGradient(128, 128, inner, 128, 128, 128); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); };
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob('rgba(255,37,64,1)', 0), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.4, depthWrite: false })); glow.scale.set(6.4, 6.4, 1); glow.position.z = -1.5; scene.add(glow);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.7, H * 2, 48, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; varying float f; void main(){ v=uv; vec4 m=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec2 v; varying float f; void main(){ gl_FragColor=vec4(vec3(1.,.93,.88)*pow(v.y,2.2)*pow(f,2.)*.075,1.); }' })); scene.add(shaft);
  let shift = 1, far = 9.8;
  return {
    resize(w, h) { cam.aspect = w / h; const p = w / h < 0.9; shift = p ? 0 : 1.95; far = p ? 14 : 10.6; cam.updateProjectionMatrix(); },
    frame(t) {
      const b = beatAt(t);
      heart.scale.set(0.94 * (1 + b * 0.022), 0.94 * (1 - b * 0.012), 0.94 * (1 + b * 0.034));
      spec.position.y = Math.sin(t * 0.6) * 0.05; spec.rotation.y = Math.sin(t * 0.22) * 0.32 + pointer.x * 0.22;
      mat.emissiveIntensity = 0.015 + b * 0.05; glow.material.opacity = 0.24 + b * 0.22; rim.intensity = 24 + b * 34;
      cam.position.set(-shift + pointer.x * 0.35 + 1.15, 0.45 + pointer.y * 0.2, far); cam.lookAt(-shift, shift ? 0 : -0.95, 0);
      renderer.render(scene, cam);
      document.documentElement.style.setProperty('--beat', b.toFixed(3));
    },
  };
};

const Lines = ({ children }: { children: string[] }) => <>{children.map((l, i) => <span className="ln" key={l}><span style={{ animationDelay: `${0.25 + i * 0.13}s` }}>{l}</span></span>)}</>;
export default function Vessel() {
  const root = useRef<HTMLDivElement>(null), mark = useRef<HTMLParagraphElement>(null);
  useReveal(root);
  useEffect(() => { if (reducedMotion()) document.documentElement.style.setProperty('--beat', '0.2'); }, []);
  useFrame(() => { const el = mark.current; if (!el) return; const r = el.parentElement!.getBoundingClientRect(); const k = clamp((innerHeight - r.top) / Math.max(1, r.height)); el.style.transform = `translateY(${(1 - k) * 55}%)`; });
  return (
    <div className="vessel" ref={root}>
      <div className="vs-grain" /><div className="vs-scan" />
      <header className="vs-nav" data-ui><a href="#">VESSEL</a><nav>{[['Collection', 'collection'], ['Manifesto', 'manifesto'], ['Enquire', 'enquire']].map(([l, i]) => <a key={l} href={`#${i}`} onClick={(e) => { e.preventDefault(); scrollToId(i); }}>{l}</a>)}</nav><span className="live"><i />54 bpm</span></header>
      <section className="vs-hero"><Scene still="vessel" setup={setup} label="Preserved anatomical heart inside a lit glass case" />
        <div className="copy" data-ui><h1 aria-label="Kept, never for sale"><Lines>{['KEPT', 'NEVER', 'FOR SALE']}</Lines></h1><p>A heart that was kept, never sold. One specimen, one case, one light that stays on.</p>
          <dl className="plaque"><div><dt>Medium</dt><dd>Preserved tissue, glass, steel</dd></div><div><dt>Dimensions</dt><dd>124 × 86 × 71 mm</dd></div><div><dt>Edition</dt><dd>1 of 1</dd></div><div><dt>Status</dt><dd className="held"><i />Held</dd></div></dl></div>
        <span className="tag a" data-ui>Aortic arch</span><span className="tag b" data-ui>Left ventricle</span><span className="tag c" data-ui>Fig. 01</span></section>
      <section className="vs-state"><p data-reveal>Some things are made to be owned. <em>This was only ever meant to be kept.</em></p></section>
      <section className="vs-coll" id="collection"><h2 data-reveal>The collection holds one object.</h2><div>{[['Acquired', 'Given, not purchased. The record shows a date and no price.'], ['Preserved', 'Held at constant temperature behind low-iron glass.'], ['Displayed', 'Lit from above for eight hours, then left in the dark.'], ['Released', 'Never. The case has no hinge.']].map(([t, b], i) => <article key={t} data-reveal style={{ transitionDelay: `${i * 0.08}s` }}><h3>{t}</h3><p>{b}</p></article>)}</div></section>
      <section className="vs-man" id="manifesto"><img src={asset('stills/vessel-detail.jpg')} alt="Detail of the specimen under red light" loading="lazy" data-reveal /><div><h2 data-reveal>Value begins where the price tag ends</h2><p data-reveal>We have grown used to asking what a thing costs before asking what it is. A heart does not answer the first question.</p><p data-reveal>So we built a case around it, put a lamp above it, and wrote down everything we knew. The line for price was left empty on purpose.</p></div></section>
      <section className="vs-enq" id="enquire"><h2 data-reveal>You may visit. You may not buy.</h2><button data-reveal>Request a viewing</button></section>
      <footer className="vs-foot"><div><span>VESSEL</span><span>Object 0001</span><span>Not for sale, 2026</span></div><p ref={mark} aria-label="Beyond price">BEYOND PRICE</p></footer>
    </div>
  );
}
