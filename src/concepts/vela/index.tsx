import { useEffect, useRef, useState } from 'react';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { Scene } from '../../lib/scene';
import { useFrame } from '../../lib/scroll';
import { HOLD, SHAPES, morph, setupVela } from './scene';

export default function Vela() {
  const [shape, setShape] = useState(0);
  const bar = useRef<HTMLSpanElement>(null);
  const blur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    morph.onChange = setShape;
    let mx = '', my = '';
    const move = (e: PointerEvent) => {
      const x = ((e.clientX / innerWidth) * 100).toFixed(1), y = ((e.clientY / innerHeight) * 100).toFixed(1);
      if (x === mx && y === my) return; // gate same-value style writes
      mx = x; my = y;
      blur.current?.style.setProperty('--mx', `${x}%`);
      blur.current?.style.setProperty('--my', `${y}%`);
    };
    const key = (e: KeyboardEvent) => { if (/^[1-5]$/.test(e.key)) morph.jump = Number(e.key) - 1; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('keydown', key);
    return () => { removeEventListener('pointermove', move); removeEventListener('keydown', key); };
  }, []);
  useFrame(() => { if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, morph.clock / HOLD)})`; });

  return (
    <div className="vela">
      <Scene still="vela-lab" setup={setupVela} />
      <div className="vela-noise" /><div className="vela-grain" /><div className="vela-blur" ref={blur} />
      <div className="vela-ui" data-ui>
        <nav className="vela-nav">
          <a href="#" className="vela-brand">VELA</a>
          <ul>{['Studio', 'Method', 'Notes', 'Inquire'].map((l, i) => <li key={l}><a href="#"><i>0{i + 1}</i> {l}</a></li>)}</ul>
        </nav>
        <main className="vela-hero">
          <span className="vela-tag">Generative design atelier</span>
          <h1><span className="s">We make</span>Algorithmic<em>elegance</em></h1>
          <p>Form found through code. Twenty-two thousand points, five geometries, one continuous gesture.</p>
          <div className="vela-actions"><button className="gold">View collection</button><button>How we think</button></div>
        </main>
        <aside className="vela-info" aria-live="polite">
          <span className="l">Active form</span>
          <span className="n" key={shape}>{SHAPES[shape]}</span>
          <span className="c">0{shape + 1} / 05</span>
          <span className="b"><span ref={bar} /></span>
        </aside>
        <footer className="vela-foot">
          <span>© 2026 Vela Lab</span>
          <div role="group" aria-label="Choose a form">
            {SHAPES.map((s, i) => <button key={s} aria-label={s} aria-pressed={i === shape} onClick={() => (morph.jump = i)} />)}
          </div>
        </footer>
      </div>
    </div>
  );
}
