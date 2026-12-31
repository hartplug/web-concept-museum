import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { Scene, type SceneSetup } from '../../lib/scene';
import { pageProgress, scrollToId, useReveal } from '../../lib/scroll';
import { lerp, seeded, smooth } from '../../lib/math';

// [scroll, camera xyz, look-at xyz]: one keyframe per section.
const PATH = [
  [0.0, -2.5, 2.7, 11.5, 0.4, 3.1, 0.4],
  [0.18, 0.0, 6.6, 10.0, 0.0, -0.6, 0.0],
  [0.36, 6.0, 3.0, 9.0, 0.0, 0.8, 0.0],
  [0.54, -6.5, 2.5, 9.5, 0.0, 2.3, 0.0],
  [0.72, 1.5, 1.55, 6.5, -0.5, 1.5, 0.0],
  [1.0, 0.0, 10.5, 0.4, -0.4, -1.0, 0.0],
];
const wind = { burst: 0 };

const setup: SceneSetup = ({ renderer, pointer, compact }) => {
  const count = compact ? 24000 : 60000;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  renderer.setClearColor('#050507');

  // Tapered five-segment blade.
  const segs = 5, W = 0.036;
  const verts: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, hw = W * 0.5 * (1 - t * 0.82);
    verts.push(-hw, t, 0, hw, t, 0); uv.push(0, t, 1, t);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const rand = seeded(15), side = Math.ceil(Math.sqrt(count)), size = 25;
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    data[i * 4] = ((i % side) + rand() * 1.6) / side * size - size / 2;
    data[i * 4 + 1] = (Math.floor(i / side) + rand() * 1.6) / side * size - size / 2;
    data[i * 4 + 2] = rand() * Math.PI * 2;
    data[i * 4 + 3] = rand();
  }
  geo.setAttribute('aBlade', new THREE.InstancedBufferAttribute(data, 4));
  geo.instanceCount = count;

  const uniforms = {
    uTime: { value: 0 }, uWindAmp: { value: 0.22 }, uMouse: { value: new THREE.Vector3(99, 0, 99) }, uMouseOn: { value: 0 }, uCam: { value: new THREE.Vector3() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aBlade; uniform float uTime, uWindAmp, uMouseOn; uniform vec3 uMouse, uCam;
      varying float vT, vVar, vClump, vFog, vSide, vGlow;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 root = aBlade.xy; float r = aBlade.w;
        float clump = n(root * .3 + 7.) * .75 + n(root * 1.1) * .25;
        float height = 1.55 * (.45 + clump * .75) + (r - .5) * .5;
        float edge = 1. - smoothstep(8.5, 12.4, length(root));
        height *= mix(.25, 1., edge);
        float t = position.y, t2 = t * t;
        vec3 p = vec3(position.x * (1.2 + r * .5), 0., 0.);
        float a = aBlade.z; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
        p.xz = R * p.xz;
        // Layered wind: a slow front, a mid roll and a fine flutter.
        float front = n(root * .16 - vec2(uTime * .55, uTime * .2));
        vec2 w = vec2(sin(root.x * .35 + uTime * 1.25) + (front - .4) * 3.4, cos(root.y * .3 + uTime * .9) * .6 + (front - .5) * 1.4) * uWindAmp;
        w += vec2(sin(uTime * 3.1 + r * 20.), cos(uTime * 2.7 + r * 14.)) * .03;
        vec2 lean = vec2(cos(a), sin(a)) * (.18 + r * .32);
        vec2 toM = root - uMouse.xz; float dm = length(toM);
        float push = 1. - smoothstep(0., 3.2, dm); push *= push * uMouseOn;
        vec2 toC = root - uCam.xz; float dc = length(toC);
        float cam = 1. - smoothstep(0., 2.6, dc); cam *= cam * smoothstep(4., 1.5, uCam.y);
        vec2 bend = lean + w + normalize(toM + 1e-4) * push * 1.5 + normalize(toC + 1e-4) * cam * 1.8;
        float len = length(bend); bend *= min(1., 1.15 / max(len, 1e-3));
        p.xz += bend * t2 * height;
        p.y = t * height * (1. - .32 * min(1.3, dot(bend, bend)) * t);
        p.xz += root;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vT = t; vVar = r; vClump = clump; vSide = uv.x; vGlow = clamp(front * 1.7 - .55, 0., 1.);
        vFog = max(smoothstep(7., 12.6, length(root)), smoothstep(11., 23., -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vT, vVar, vClump, vFog, vSide, vGlow;
      vec3 s(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec3 base = s(vec3(.039,.078,.031)), mid = s(vec3(.102,.176,.063)), tip = s(vec3(.788,.643,.353)), green = s(vec3(.247,.353,.094)), warm = s(vec3(.878,.761,.502));
        vec3 top = mix(green, tip, smoothstep(.38, .95, vVar * .5 + vClump * .6));
        top = mix(top, warm, step(.93, vVar));
        vec3 c = mix(base * .35, mid, smoothstep(0., .5, vT));
        c = mix(c, top, smoothstep(.35, 1., vT));
        c *= .30 + 1.05 * vGlow * vT + .28 * vT;
        c *= .82 + .36 * abs(vSide - .5) * 2.;
        c = mix(c, s(vec3(.0196,.0196,.0275)), vFog);
        gl_FragColor = vec4(c * 1.05, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const grass = new THREE.Mesh(geo, mat);
  grass.frustumCulled = false;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.MeshBasicMaterial({ color: '#040504' }));
  ground.rotation.x = -Math.PI / 2;
  // Drifting pollen catches the warm tip colour.
  const pn = 260, pp = new Float32Array(pn * 3);
  for (let i = 0; i < pn; i++) { pp[i * 3] = (rand() - 0.5) * 18; pp[i * 3 + 1] = rand() * 5; pp[i * 3 + 2] = (rand() - 0.5) * 16; }
  const pollen = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pp, 3)), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; varying float a; void main(){ vec3 p = position; p.y = mod(p.y + uTime * .12, 5.); p.x += sin(uTime * .3 + position.z * 3.) * .6;
      vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(9., 34. / -mv.z); a = smoothstep(0.,1.,p.y) * smoothstep(5.,3.,p.y) * (.4 + .6 * sin(uTime + position.x * 9.)); }`,
    fragmentShader: `varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .78, .42, smoothstep(.5, 0., d) * a * .5); }`,
  }));
  scene.add(ground, grass, pollen);

  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const look = new THREE.Vector3();
  let sp = pageProgress(), time = 0, aspectPull = 0;
  return {
    resize(w, h) { camera.aspect = w / h; camera.fov = w < 768 ? 54 : 42; camera.updateProjectionMatrix(); aspectPull = w < 768 ? 0.6 : 0; },
    frame(t, dt) {
      sp += (pageProgress() - sp) * (1 - Math.exp(-dt * 4));
      let i = 0; while (i < PATH.length - 2 && sp > PATH[i + 1][0]) i++;
      const a = PATH[i], b = PATH[i + 1], e = smooth(Math.min(1, Math.max(0, (sp - a[0]) / (b[0] - a[0]))));
      camera.position.set(lerp(a[1], b[1], e) + pointer.x * 0.35, lerp(a[2], b[2], e) + pointer.y * 0.12, lerp(a[3], b[3], e) + aspectPull);
      camera.lookAt(look.set(lerp(a[4], b[4], e), lerp(a[5], b[5], e), lerp(a[6], b[6], e)));
      camera.updateMatrixWorld();
      let speed = 1;
      uniforms.uWindAmp.value = 0.22;
      if (wind.burst > 0) {
        wind.burst = Math.max(0, wind.burst - dt * 0.9);
        const g = smooth(Math.min(1, wind.burst / 4)); speed += g * 2.4; uniforms.uWindAmp.value += g * 0.45;
      }
      time = t === 6 && time === 0 ? 6 : time + dt * speed * (t === 6 ? 0 : 1);
      uniforms.uTime.value = time;
      uniforms.uCam.value.copy(camera.position);
      ray.setFromCamera(ndc.set(pointer.x, pointer.y), camera);
      if (ray.ray.intersectPlane(floor, hit)) uniforms.uMouse.value.copy(hit);
      uniforms.uMouseOn.value = pointer.active;
      renderer.render(scene, camera);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
};

const pillars = [
  ['Real-time', 'Every blade is placed, bent and lit on the GPU, sixty times a second. Nothing here is a recording.'],
  ['Atmospheric', 'Fog, falloff and a slow wind front give the page weather. It changes while you read.'],
  ['Yours', 'Height, density, colour and wind are a handful of numbers. Tune them and the field becomes your brand.'],
];

export default function Grass() {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root, { threshold: 0.1, margin: '0px 0px -12% 0px' });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as HTMLElement).closest?.('button, a, input')) return;
      e.preventDefault();
      wind.burst = 4;
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return (
    <div className="grass" ref={root}>
      <div className="grass-canvas"><Scene still="grass" setup={setup} maxDpr={1.75} /></div>
      <div className="grass-vignette" />
      <div className="grass-content" data-ui>
        <section className="grass-hero" id="top">
          <span className="pill" data-reveal>Generative Landings</span>
          <h1 data-reveal data-d="1">The web, alive.</h1>
          <p data-reveal data-d="2">A field of sixty thousand blades that answers to wind, scroll and your hand.</p>
          <button className="go" data-reveal data-d="3" onClick={() => scrollToId('manifesto')}>Begin</button>
          <button className="gust" onClick={() => (wind.burst = 4)}>Press <kbd>Space</kbd> for wind</button>
        </section>
        <section className="grass-manifesto" id="manifesto"><p data-reveal>Pages don’t have to feel like pages. They can feel like landscapes — atmospheric, alive, breathing in time with the cursor.</p></section>
        <section className="grass-pillars">
          {pillars.map(([t, b], i) => <article key={t} data-reveal data-d={i + 1}><i>0{i + 1}</i><h2>{t}</h2><p>{b}</p></article>)}
        </section>
        <section className="grass-stats">
          {[['60K', 'Blades simulated'], ['60', 'FPS target'], ['6', 'Camera keyframes'], ['0ms', 'Pre-render delay']].map(([v, l], i) => <div key={l} data-reveal data-d={i + 1}><b>{v}</b><span>{l}</span></div>)}
        </section>
        <section className="grass-quote"><blockquote data-reveal>“The best interface I ever used was a meadow.”</blockquote><cite data-reveal data-d="1">Studio notebook</cite></section>
        <section className="grass-cta"><h2 data-reveal>Plant your own field.</h2><p data-reveal data-d="1">Start with one blade. The rest is wind.</p><button className="go" data-reveal data-d="2" onClick={() => scrollToId('top')}>Begin</button></section>
      </div>
    </div>
  );
}
