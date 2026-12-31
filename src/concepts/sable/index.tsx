import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/archivo';
import './style.css';
import { reducedMotion } from '../../lib/env';
import { Scene, type SceneSetup } from '../../lib/scene';
import { useFrame } from '../../lib/scroll';
import { buildWatch } from './watch';

const focus = { target: 0 };
/** Three framings, chosen from the 01 to 03 rail. */
const VIEWS = [
  { p: [0, 0, 13.4], l: [0, 0, 0], ry: -0.34, rx: 0.1 },
  { p: [0.25, -0.25, 6.0], l: [0.1, -0.12, 0], ry: 0.16, rx: 0.04 },
  { p: [0.7, 1.1, 7.6], l: [0.15, 1.05, 0], ry: 0.62, rx: 0.12 },
];

const setup: SceneSetup = ({ renderer, pointer, reduced }) => {
  renderer.toneMappingExposure = 0.95; renderer.setClearColor('#0b0b0c');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const { watch, tick, dialMat } = buildWatch(renderer);
  scene.add(watch);
  // Pool of light on the charcoal behind the watch.
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), new THREE.ShaderMaterial({ depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float d=length((v-vec2(.5,.52))*vec2(1.5,1.1)); vec3 c=mix(vec3(.0135,.0145,.0145),vec3(.0033,.0033,.0036),smoothstep(0.,.36,d)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
  pool.position.z = -7; scene.add(pool);
  const key = new THREE.PointLight('#ffe9c4', 60, 30), rim = new THREE.DirectionalLight('#bfe0d0', 1.1); rim.position.set(6, 2, -2); scene.add(key, rim, new THREE.DirectionalLight('#fff', 0.5));
  const p = new THREE.Vector3(0, 0, 13.4), l = new THREE.Vector3(); let ry = -0.34, rx = 0.1, portrait = false, W = 1, H = 1;
  return {
    resize(w, h) { W = w; H = h; cam.aspect = w / h; portrait = h > w; cam.fov = portrait ? 40 : 30; cam.updateProjectionMatrix(); },
    frame(t, dt) {
      const v = VIEWS[focus.target], k = reduced ? 1 : 1 - Math.exp(-dt * 2.2);
      p.lerp(new THREE.Vector3(...(v.p as [number, number, number])), k); l.lerp(new THREE.Vector3(...(v.l as [number, number, number])), k); ry += (v.ry - ry) * k; rx += (v.rx - rx) * k;
      cam.position.copy(p); cam.lookAt(l); if (portrait) cam.setViewOffset(W, H, 0, H * 0.17, W, H); else cam.clearViewOffset();
      watch.rotation.set(rx + pointer.y * -0.05 + Math.sin(t * 0.23) * 0.018, ry + pointer.x * 0.12 + Math.sin(t * 0.31) * 0.03, 0.03); watch.position.set(Math.sin(t * 0.17) * 0.06, Math.cos(t * 0.21) * 0.05, 0);
      key.position.set(pointer.x * 5 - 1, pointer.y * 4 + 2, 6); dialMat.map!.center.set(0.5, 0.5); dialMat.map!.rotation = pointer.x * 0.7 + pointer.y * 0.4;
      tick(t, !reduced); renderer.render(scene, cam);
    },
  };
};

function Magnetic({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  return <button ref={ref} className={className} onClick={onClick}
    onPointerMove={(e) => { if (reducedMotion() || e.pointerType !== 'mouse') return; const r = ref.current!.getBoundingClientRect(); ref.current!.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.22}px ${(e.clientY - r.top - r.height / 2) * 0.3}px`; }}
    onPointerLeave={() => { ref.current!.style.translate = ''; }}>{children}</button>;
}

export default function Sable() {
  const [view, setView] = useState(0), light = useRef<HTMLDivElement>(null), m = useRef({ x: 0.5, y: 0.4, tx: 0.5, ty: 0.4 });
  const go = (i: number) => { focus.target = i; setView(i); };
  useEffect(() => { focus.target = 0; const f = (e: PointerEvent) => { m.current.tx = e.clientX / innerWidth; m.current.ty = e.clientY / innerHeight; }; addEventListener('pointermove', f, { passive: true }); return () => removeEventListener('pointermove', f); }, []);
  useFrame((_, dt) => { const s = m.current, k = 1 - Math.exp(-dt * 2.4); s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; if (light.current) light.current.style.transform = `translate(${s.x * innerWidth}px, ${s.y * innerHeight}px)`; });
  return (
    <div className={`sable v${view}`}>
      <Scene still="sable" setup={setup} label="Skeleton automatic watch with a green sunburst dial" />
      <div className="sb-light" ref={light} /><div className="sb-grain" />
      <div className="sb-ui" data-ui>
        <header><a href="#">Sable</a><nav>{['Watches', 'Movement', 'Atelier', 'Contact'].map((l) => <a key={l} href="#">{l}</a>)}</nav></header>
        <main><span className="eb">CALIBRE 09</span><h1>Time,<em>uncovered</em></h1><p>Everything that keeps the hour is left in view. Nothing has been added to explain it.</p><div><Magnetic className="gold">Reserve</Magnetic><Magnetic onClick={() => go(1)}>The movement</Magnetic></div></main>
        <ol>{['The watch', 'The movement', 'The dial'].map((l, i) => <li key={l}><button aria-pressed={i === view} aria-label={l} onClick={() => go(i)}>0{i + 1}<span>{l}</span></button></li>)}</ol>
      </div>
    </div>
  );
}
