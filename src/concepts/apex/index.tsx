import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { Scene, studioEnv, type SceneSetup } from '../../lib/scene';
import { pageProgress, useFrame, useReveal } from '../../lib/scroll';

const setup: SceneSetup = ({ renderer, pointer, compact }) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.z = 7;
  // City-like contrast: tall window strips, one warm bank, one cool bank.
  const strips: Parameters<typeof studioEnv>[1] = [
    { pos: [0, 12, 2], size: [10, 5], color: '#fff6e6', power: 5 },
    { pos: [-12, 3, 5], size: [2.2, 13], color: '#ffd9a8', power: 9 },
    { pos: [-9, 0, 9], size: [0.8, 14], color: '#ffffff', power: 9 },
    { pos: [12, 2, 3], size: [2.4, 14], color: '#a9dcff', power: 8 },
    { pos: [8, -1, 10], size: [0.7, 12], color: '#ffffff', power: 8 },
    { pos: [3, -10, -4], size: [12, 3], color: '#d8a8b8', power: 3 },
    { pos: [-4, 4, -13], size: [3, 9], color: '#ffe9d0', power: 6 },
    { pos: [6, 1, -13], size: [1.5, 12], color: '#bfe6ff', power: 7 },
  ];
  scene.environment = studioEnv(renderer, strips, '#2a2233');

  // A soft backdrop inside the scene gives the glass something real to bend.
  const back = new THREE.Mesh(new THREE.PlaneGeometry(34, 20), new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; void main(){ float d = length((v - vec2(.5,.56)) * vec2(1.5,1.1));
      vec3 c = mix(vec3(.062,.042,.085), vec3(.0035,.003,.006), smoothstep(0.,.36,d)); 
      float bars = smoothstep(.0035,.0,abs(fract(v.x*14.)-.5)-.006) * smoothstep(.42,.1,d);
      c += bars * mix(vec3(.32,.2,.1), vec3(.08,.22,.32), smoothstep(.35,.65,v.x)) * .55;
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }));
  back.position.z = -6;
  scene.add(back);

  const group = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, compact ? 1 : 1), new THREE.MeshPhysicalMaterial({
    roughness: 0.04, metalness: 0, transmission: 1, thickness: 0.75, ior: 1.55, dispersion: 4.5,
    attenuationDistance: 2.2, attenuationColor: new THREE.Color('#f3eee0'), clearcoat: 1, clearcoatRoughness: 0.05,
    envMapIntensity: 1.1, flatShading: true, iridescence: 0.35, iridescenceIOR: 1.35,
  }));
  const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: '#f3e3c4', transparent: true, opacity: 0.18 }));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: '#f1c98d', metalness: 1, roughness: 0.18, flatShading: true }));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.006, 8, 160), new THREE.MeshBasicMaterial({ color: '#d8a8b8', transparent: true, opacity: 0.75 }));
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.003, 8, 160), new THREE.MeshBasicMaterial({ color: '#8fc4d8', transparent: true, opacity: 0.55 }));
  group.add(glass, inner, core, halo, halo2);
  scene.add(group);

  let shift = 0;
  return {
    resize(w, h) {
      camera.aspect = w / h;
      camera.position.z = w < 768 ? 9.4 : 7;
      camera.updateProjectionMatrix();
      shift = w < 768 ? 0 : 1.55;
    },
    frame(t, dt) {
      const sp = pageProgress();
      group.rotation.x += (-pointer.y * 0.35 - group.rotation.x) * 0.04;
      group.rotation.y += (pointer.x * 0.5 - group.rotation.y) * 0.04;
      glass.rotation.y += (sp * Math.PI * 1.8 + t * 0.09 - glass.rotation.y) * 0.05;
      glass.rotation.z = t * 0.06;
      halo.rotation.x = 1.1 + t * 0.18; halo.rotation.y = -t * 0.12;
      halo2.rotation.x = 2 - t * 0.1; halo2.rotation.y = t * 0.15;
      inner.rotation.x = core.rotation.x = -t * 0.25; inner.rotation.z = core.rotation.z = t * 0.15;
      group.scale.setScalar((1 + Math.sin(t * 0.7) * 0.02) * (1 - sp * 0.18));
      // Slides from the right of the headline to the centre, then behind the cards.
      const x = shift * Math.cos(Math.min(1, sp * 5) * Math.PI * 0.5) + (sp > 0.2 ? Math.sin((sp - 0.2) * 7) * shift * 0.5 : 0);
      group.position.x += (x - group.position.x) * Math.min(1, dt * 4);
      // The closing headline sits below the solid instead of on top of it.
      const lift = Math.min(1, Math.max(0, (sp - 0.84) / 0.14)); group.position.y = shift === 0 ? 0.7 + lift * 0.3 : lift * 1.05; if (lift > 0) group.position.x *= 1 - lift * 0.2;
      renderer.render(scene, camera);
    },
  };
};

const pillars = [
  ['Refraction', 'Light slows as it enters the solid and changes direction. An index of 1.55 sits just above window glass, enough to bend the room without losing it.'],
  ['Dispersion', 'Each wavelength bends by a different amount. Split them far enough and every edge carries a thin spectrum, from warm gold to cool blue.'],
  ['Environment', 'Glass has no colour of its own. It borrows the room: tall windows, light strips and the dark between them.'],
];

export default function Apex() {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useReveal(root, { threshold: 0.15 });
  useFrame(() => { if (bar.current) bar.current.style.transform = `scaleX(${pageProgress()})`; });
  useEffect(() => {
    const items = root.current!.querySelectorAll('.apex-hero > *');
    const ids = [...items].map((el, i) => setTimeout(() => el.classList.add('in'), 200 + i * 220));
    return () => ids.forEach(clearTimeout);
  }, []);
  return (
    <div className="apex" ref={root}>
      <div className="apex-canvas"><Scene still="apex" setup={setup} /></div>
      <div className="apex-vignette" /><div className="apex-grain" />
      <div className="apex-bar" ref={bar} />
      <div className="apex-content" data-ui>
        <section className="apex-hero">
          <span className="eyebrow">Apex glass study</span>
          <h1>Light, <em>refracted.</em></h1>
          <p>One solid, one room, and everything that happens to light between them.</p>
          <span className="credit">Dispersion 4.5, index 1.55</span>
          <span className="hint">Scroll</span>
        </section>
        <section className="apex-manifesto"><p data-reveal>For decades software was paint on a flat wall. Now <em>software has earned its first material.</em></p></section>
        <section className="apex-pillars">
          {pillars.map(([t, b], i) => (
            <article className="apex-card" data-reveal key={t} style={{ transitionDelay: `${i * 0.12}s` }}><em>{t}</em><p>{b}</p></article>
          ))}
        </section>
        <section className="apex-stats">
          {[['1.55', 'Index of refraction'], ['4.5', 'Dispersion'], ['1.0', 'Transmission'], ['2.2u', 'Attenuation distance']].map(([v, l], i) => (
            <div data-reveal key={l} style={{ transitionDelay: `${i * 0.08}s` }}><em>{v}</em><span>{l}</span></div>
          ))}
        </section>
        <section className="apex-quote"><blockquote data-reveal>“You do not look at glass. You look at what it does to everything else.”</blockquote></section>
        <section className="apex-cta"><h2 data-reveal>Lift it <em>onto your hero</em></h2><button data-reveal>Use this material</button></section>
      </div>
    </div>
  );
}
