import '@fontsource-variable/manrope';
import '@fontsource-variable/playfair-display';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import './style.css';
import { asset, isCompact, reducedMotion } from '../../lib/env';
import { NOISE, Scene, shaderQuad, type SceneSetup } from '../../lib/scene';
import { pinProgress, scrollToId, useFrame, useLenis, useReveal } from '../../lib/scroll';
import { clamp, lerp, seg, smooth } from '../../lib/math';
import { bakeRings, jewelleryKit, softShadow } from './ring';

const scrub = { hero: 0, reveal: 0 };

/** Hero: one continuous push from the whole ring to a macro of the stone. */
const heroSetup: SceneSetup = ({ renderer, compact }) => {
  const scene = new THREE.Scene();
  renderer.setClearColor('#ffffff'); renderer.toneMappingExposure = 1.15;
  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 40);
  const kit = jewelleryKit(renderer);
  const ring = kit.make('solitaire');
  ring.rotation.set(0.5, -0.62, 0);
  const second = kit.make('stack'); second.position.set(-1.85, -0.92, -1.9); second.rotation.set(1.42, 0.12, 0.7);
  const shadow = softShadow(4.6, 2.3, 0.5); shadow.position.set(0.15, -1.08, 0.1);
  const shadow2 = softShadow(3.6, 2.6, 0.34); shadow2.position.set(-1.85, -1.07, -1.9);
  scene.add(shadow, shadow2, ring, second);
  const from = new THREE.Vector3(-0.5, 1.1, 9.2), to = new THREE.Vector3(0.75, 3.15, 1.7), look = new THREE.Vector3(), l0 = new THREE.Vector3(-1.25, 0.05, 0), l1 = new THREE.Vector3(-0.2, 1.05, 0.55);
  let portrait = compact;
  return {
    resize(w, h) { portrait = h > w; cam.aspect = w / h; cam.fov = portrait ? 38 : 26; cam.updateProjectionMatrix(); },
    frame() {
      const p = smooth(scrub.hero);
      cam.position.lerpVectors(from, to, p);
      look.lerpVectors(l0, l1, p); if (portrait) { look.x = lerp(-0.1, 0, p); look.y -= lerp(0.55, 0.12, p); }
      cam.lookAt(look);
      ring.rotation.y = lerp(-0.62, -0.18, p); ring.rotation.x = lerp(0.5, 0.62, p);
      renderer.render(scene, cam);
    },
  };
};

/** Reveal: a different framing. Two rings turn until both stones meet the lens. */
const revealSetup: SceneSetup = ({ renderer }) => {
  const scene = new THREE.Scene();
  renderer.toneMappingExposure = 1.1;
  const bg = shaderQuad(`varying vec2 vUv; void main(){ float d = length((vUv - vec2(.68,.55)) * vec2(1.3,1.)); vec3 c = mix(vec3(1.), vec3(.93,.885,.9), smoothstep(.15,.95,d)); gl_FragColor = vec4(c,1.); }`, {});
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 40);
  const kit = jewelleryKit(renderer), a = kit.make('signet'), b = kit.make('halo');
  scene.add(a, b);
  const shadow = softShadow(6, 3.2, 0.36); shadow.position.set(0.3, -1.42, 0); scene.add(shadow);
  let shift = 1;
  return {
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); shift = w > h ? 1.15 : 0; },
    frame() {
      const p = smooth(scrub.reveal);
      cam.position.set(-shift, 0.5, lerp(7.6, 5.7, p)); cam.lookAt(-shift, 0, 0);
      a.position.set(0.35, 0.05, 0.4); a.rotation.set(lerp(-0.5, 1.02, p), lerp(-1.6, -0.42, p), lerp(0.5, 0.12, p));
      b.position.set(-0.45, -0.25, -0.75); b.rotation.set(lerp(1.5, 0.75, p), lerp(1.5, 0.62, p), -0.3);
      renderer.autoClear = false; renderer.clear(); renderer.render(bg.scene, bg.camera); renderer.clearDepth(); renderer.render(scene, cam);
    },
  };
};

const waterSetup: SceneSetup = ({ renderer, pointer }) => {
  renderer.toneMapping = THREE.NoToneMapping;
  const u = { t: { value: 0 }, a: { value: 1.7 }, m: { value: new THREE.Vector3() } };
  const q = shaderQuad(`varying vec2 vUv; uniform float t, a; uniform vec3 m; ${NOISE}
    float hgt(vec2 p){ float h = 0.;
      vec2 w = p + .35 * vec2(fbm(p * 1.4 + t * .05), fbm(p * 1.4 - t * .06 + 7.));
      h += fbm(w * 2.2 + t * .07) * .9;
      for (int i = 0; i < 3; i++) { float fi = float(i); vec2 c = vec2(a * (.35 + .28 * fi), .35 + .25 * sin(fi * 2.)); float d = length(p - c); h += sin(d * 34. - t * (1.1 + fi * .2)) * .05 * exp(-d * 2.6); }
      vec2 mp = vec2(m.x * a, m.y); float d = length(p - mp); h += sin(d * 40. - t * 3.) * .07 * exp(-d * 5.) * m.z;
      return h; }
    void main(){ vec2 p = vec2(vUv.x * a, vUv.y); float e = .004; float h = hgt(p);
      vec3 n = normalize(vec3((h - hgt(p + vec2(e,0.))) / e, (h - hgt(p + vec2(0.,e))) / e, 5.5));
      float l = dot(n, normalize(vec3(.45,.7,.75))); float s = pow(max(0., dot(reflect(vec3(0,0,-1), n), normalize(vec3(.3,.55,.8)))), 26.);
      vec3 c = mix(vec3(.79,.815,.845), vec3(.985,.985,.99), smoothstep(.35, .98, l)); c = mix(c, vec3(.985,.93,.945), .3 * smoothstep(.55, .85, fbm(p * 1.7 + 3. - t * .03))); c += s * .35;
      gl_FragColor = vec4(min(c, 1.), 1.); }`, u);
  return {
    resize(w, h) { u.a.value = w / h; },
    frame(t) { u.t.value = t; u.m.value.set(pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5, pointer.active); renderer.render(q.scene, q.camera); },
  };
};

const products = [['Vow', 680], ['Twin Vow', 760], ['Signet', 820], ['Seven', 940], ['Stack', 720], ['Open Letter', 540]] as const;
const ringImg = (i: number) => asset(`assets/lucid/ring${i}.png`);

function Rail() {
  const pin = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), hud = useRef<HTMLDivElement>(null), count = useRef<HTMLSpanElement>(null), rule = useRef<HTMLSpanElement>(null);
  const [mobile, setMobile] = useState(isCompact());
  const st = useRef({ p: 0, last: 0, skew: 0 });
  useEffect(() => { const m = matchMedia('(max-width: 767px)'); const f = () => setMobile(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  useFrame((_, dt) => {
    if (mobile || !pin.current || !track.current) return;
    const s = st.current, D = Math.max(1, track.current.scrollWidth - innerWidth), O = innerHeight * 1.1;
    pin.current.style.height = `${D + O + innerHeight}px`;
    s.p += (pinProgress(pin.current) - s.p) * (1 - Math.exp(-dt * 9));
    const y = s.p * (D + O), slide = clamp(y / D), open = seg(y, D, D + O);
    track.current.style.transform = `translateX(${-slide * D}px)`;
    const vel = clamp(((y - s.last) / Math.max(dt, 0.001)) * -0.006, -14, 14); s.last = y;
    s.skew += ((reducedMotion() ? 0 : vel) - s.skew) * (1 - Math.exp(-dt * 7));
    track.current.style.setProperty('--skew', `${s.skew.toFixed(2)}deg`); track.current.style.setProperty('--drift', `${slide * 12}%`);
    count.current!.textContent = `0${Math.min(6, 1 + Math.floor(slide * 5.999))} / 06`; rule.current!.style.transform = `scaleX(${slide})`;
    hud.current!.style.opacity = String(1 - seg(open, 0, 0.25));
    panel.current!.style.width = `${open * 100}%`; inner.current!.style.transform = `translateX(-50%) scale(${lerp(1.12, 1, open)})`;
    scrub.reveal = open;
  });
  return (
    <div className="lc-railpin" ref={pin} id="archive">
      <section className="lc-rail" aria-label="Archive">
        <div className="track" ref={track}>{products.map(([n, price], i) => (
          <article key={n}><span className="idx">{i + 1}</span><img src={ringImg(i + 1)} alt={`${n} ring, silver with a pink heart-cut stone`} /><h3>{n}</h3><p>Pink sapphire · <b>${price}</b></p><button>Add</button></article>
        ))}</div>
        <div className="hud" ref={hud}><span ref={count}>01 / 06</span><i><span ref={rule} /></i></div>
        {!mobile && <div className="panel" ref={panel}><div ref={inner}><Scene still="lucid-reveal" setup={revealSetup} /><p>Worn, not<br />displayed.<small>Spring 2026</small></p></div></div>}
      </section>
    </div>
  );
}

const FLOAT = [{ x: 47, y: 47, s: 150, a: 14, v: 0.7 }, { x: 63, y: 60, s: 185, a: 18, v: 0.55 }, { x: 79, y: 45, s: 135, a: 13, v: 0.8 }, { x: 88, y: 68, s: 165, a: 16, v: 0.62 }];
function FloatingRings() {
  const refs = useRef<(HTMLImageElement | null)[]>([]), host = useRef<HTMLDivElement>(null), mouse = useRef({ x: -9999, y: -9999 });
  const st = useRef(FLOAT.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0 })));
  useEffect(() => { const m = (e: PointerEvent) => { mouse.current = { x: e.clientX, y: e.clientY }; }; addEventListener('pointermove', m, { passive: true }); return () => removeEventListener('pointermove', m); }, []);
  useFrame((now, dt) => {
    const box = host.current?.getBoundingClientRect(); if (!box || box.top > innerHeight) return;
    const t = reducedMotion() ? 1 : now;
    st.current.forEach((r, i) => {
      const el = refs.current[i], f = FLOAT[i]; if (!el || !el.offsetWidth) return;
      const fy = Math.sin(t * f.v + i * 2) * f.a, fx = Math.cos(t * f.v * 0.73 + i * 2) * f.a * 0.5, tilt = Math.sin(t * f.v * 0.9 + i * 2) * 12;
      const dx = box.left + el.offsetLeft + el.offsetWidth / 2 + fx + r.ox - mouse.current.x, dy = box.top + el.offsetTop + el.offsetHeight / 2 + fy + r.oy - mouse.current.y, d = Math.hypot(dx, dy) || 1, R = 240;
      if (d < R) { const push = (1 - d / R) * 1500; r.vx += (dx / d) * push * dt; r.vy += (dy / d) * push * dt; }
      r.vx += -r.ox * 26 * dt; r.vy += -r.oy * 26 * dt; r.vx *= 0.9; r.vy *= 0.9; r.ox += r.vx * dt; r.oy += r.vy * dt;
      el.style.transform = `translate(${fx + r.ox}px, ${fy + r.oy}px) rotateX(${tilt}deg) rotateY(${tilt * 1.4}deg)`;
    });
  });
  return <div className="float" ref={host} aria-hidden>{FLOAT.map((f, i) => <img key={i} ref={(e) => { refs.current[i] = e; }} src={ringImg(i + 1)} alt="" style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.s }} />)}</div>;
}

export default function Lucid() {
  const root = useRef<HTMLDivElement>(null), hero = useRef<HTMLElement>(null), copy = useRef<HTMLDivElement>(null), cue = useRef<HTMLElement>(null);
  useLenis({ lerp: 0.15, wheelMultiplier: 1.3 });
  useReveal(root, { margin: '0px 0px -12% 0px', threshold: 0 });
  useEffect(() => { if (new URLSearchParams(location.search).has('bake')) (window as unknown as { __bake: unknown }).__bake = bakeRings(); }, []);
  const chars = useCallback((s: string) => [...s].map((c, i) => <span key={i} className="ch" aria-hidden>{c}</span>), []);
  useFrame(() => {
    if (!hero.current) return;
    const p = pinProgress(hero.current);
    scrub.hero += (p - scrub.hero) * 0.3;
    const out = seg(scrub.hero, 0.6, 1);
    copy.current!.querySelectorAll<HTMLElement>('.ch, .fade').forEach((el, i, all) => {
      const k = seg(out, (i / all.length) * 0.6, (i / all.length) * 0.6 + 0.4);
      el.style.opacity = String(1 - k); el.style.transform = `translateY(${-26 * k}px)`; el.style.filter = k ? `blur(${8 * k}px)` : '';
    });
    cue.current!.style.setProperty('--s', String(1 - seg(p, 0, 0.5)));
  });
  return (
    <div className="lucid" ref={root}>
      <header className="lc-head" data-ui><a href="#">LUCID</a><nav><a href="#archive" onClick={(e) => { e.preventDefault(); scrollToId('archive'); }}>Archive</a><a href="#about" onClick={(e) => { e.preventDefault(); scrollToId('about'); }}>About</a><button>[ Bag ]</button></nav></header>
      <section className="lc-hero" ref={hero}><div>
        <Scene still="lucid" setup={heroSetup} label="A silver ring set with a pink heart-cut stone" />
        <div className="copy" ref={copy} data-ui><h1 aria-label="Clear intent"><span>{chars('CLEAR')}</span><span>{chars('INTENT')}</span></h1>
          <p className="fade">Heart-cut stones set in solid silver. Each piece cast once, finished by hand, never repeated.</p>
          <ul className="fade"><li>Hand finished</li><li>Sterling 925</li><li>From $540</li></ul></div>
        <span className="cue" ref={cue} data-ui>Scroll</span>
      </div></section>
      <div className="lc-marquee" aria-hidden><div>{[0, 1].map((k) => <span key={k}>{['Cast once', 'Finished by hand', 'Never repeated', 'Sterling 925', 'Cast once', 'Finished by hand', 'Never repeated', 'Sterling 925'].map((w, i) => <span key={i}>{w} <i>●</i> </span>)}</span>)}</div></div>
      <Rail />
      <section className="lc-split" id="about">
        <div><h2 data-reveal>Nothing here is<br />made twice.</h2>
          <p data-reveal>Every stone is cut to a heart by hand, so no two faces catch the light the same way. We set them flush into solid silver, then finish the shoulders on a wheel until the seam disappears.</p>
          <p data-reveal>The moulds are broken after each run. What you own is the only one of its kind, and it will outlast the season it was made in.</p>
          <dl data-reveal>{[['1 of 1', 'Per casting'], ['925', 'Sterling'], ['Lifetime', 'Guarantee']].map(([v, l]) => <div key={l}><dd>{v}</dd><dt>{l}</dt></div>)}</dl></div>
        <img src={asset('assets/lucid/macro.jpg')} alt="Close view of the heart-cut stone" loading="lazy" />
      </section>
      <footer className="lc-foot">
        <div className="water"><Scene still="lucid-water" setup={waterSetup} maxDpr={1} /></div><FloatingRings />
        <div className="cols">{[['Studio', ['Casting', 'Finishing', 'Repairs']], ['Index', ['Archive', 'About', 'Care']]].map(([h, l]) => <div key={h as string}><h3>{h}</h3>{(l as string[]).map((x) => <a key={x} href="#about">{x}</a>)}</div>)}
          <form onSubmit={(e) => { e.preventDefault(); const b = e.currentTarget.querySelector('button')!; b.textContent = 'Preview only'; }}><h3>List</h3><label><span className="sr">Email</span><input type="email" placeholder="Email address" required /></label><button>JOIN</button></form></div>
        <p className="mark" aria-hidden>LUCID</p><div className="base"><span>Heart-cut silver</span><span>Est. 2026</span></div>
      </footer>
    </div>
  );
}
