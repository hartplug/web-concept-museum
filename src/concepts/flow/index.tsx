import { useEffect, useRef, useState } from 'react';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { asset, hasWebGL, reducedMotion } from '../../lib/env';
import { stage, useReveal } from '../../lib/scroll';
import { createFluid } from './fluid';

function Fluid() {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(!hasWebGL());
  useEffect(() => {
    document.documentElement.dataset.ready = '1';
    if (failed) return;
    const canvas = document.createElement('canvas');
    host.current!.appendChild(canvas);
    let sim: ReturnType<typeof createFluid> = null;
    try { sim = createFluid(canvas, reducedMotion()); } catch (e) { console.warn('Fluid fallback:', e); }
    if (!sim) { canvas.remove(); setFailed(true); return; }
    let id = 0, last = performance.now();
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      const dt = Math.min(0.0166, (now - last) / 1000);
      last = now;
      if (stage.visible) sim.frame(dt);
    };
    id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); sim.dispose(); canvas.remove(); };
  }, [failed]);
  return <div className="scene is-live" ref={host} style={failed ? { backgroundImage: `url(${asset('stills/flow.jpg')})` } : undefined} aria-hidden />;
}

const pillars = [
  ['Real physics', 'Velocity, pressure and colour are solved on the GPU every frame. Currents curl because the equations say so.'],
  ['One signature visual', 'The interface stays cream on near-black. All the colour on this page is yours, painted as you move.'],
  ['You own the source', 'No engine and no plug-in. Six short passes you can read in an afternoon and shape into your own.'],
];

export default function Flow() {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);
  return (
    <div className="flow" ref={root}>
      <div className="flow-canvas"><Fluid /></div><div className="flow-vignette" /><div className="flow-grain" />
      <div className="flow-content" data-ui>
        <header className="flow-head"><b>Tide</b><span>Generative studio</span></header>
        <section className="flow-hero">
          <h1 data-reveal>Move <em>through it.</em></h1>
          <p data-reveal>Your pointer is the brush. Drag slowly for ribbons, quickly for weather.</p>
          <span className="hint" data-reveal>Drag to paint, scroll to read</span>
        </section>
        <section className="flow-manifesto"><p data-reveal>Water never repeats a gesture. We think a page should have the same manners.</p></section>
        <section className="flow-pillars">{pillars.map(([t, b], i) => <article key={t} data-reveal style={{ transitionDelay: `${i * 0.1}s` }}><h2>{t}</h2><p>{b}</p></article>)}</section>
        <section className="flow-quote"><blockquote data-reveal>“We stopped decorating the screen and started giving it a current.”</blockquote></section>
        <section className="flow-cta"><h2 data-reveal>Bring it to <em>your hero</em></h2><button data-reveal>Start a project</button></section>
      </div>
    </div>
  );
}
