import { useEffect, useRef, useState } from 'react';
import '@fontsource-variable/imbue/opsz.css';
import '@fontsource-variable/manrope';
import './style.css';
import { hasWebGL, asset } from '../../lib/env';
import { Scene } from '../../lib/scene';
import { scrollToId, useReveal } from '../../lib/scroll';
import { mirror, setupBull, setupHero } from './scenes';

const Mark = ({ className }: { className?: string }) => <svg className={className} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="32" cy="32" r="29" /><ellipse cx="32" cy="32" rx="29" ry="10" transform="rotate(-35 32 32)" /><path d="M20 24c2 13 5 20 12 26 7-6 10-13 12-26-5 3-8 3-12-1-4 4-7 4-12 1Z" fill="currentColor" stroke="none" /><circle cx="56" cy="16" r="3.4" fill="currentColor" stroke="none" /></svg>;
/** Lens map: red bends x, green bends y, the centre stays neutral. */
const LENS = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><defs><linearGradient id="x"><stop offset="0" stop-color="#f00"/><stop offset=".22" stop-color="#800000"/><stop offset=".78" stop-color="#800000"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop offset="0" stop-color="#0f0"/><stop offset=".24" stop-color="#008000"/><stop offset=".76" stop-color="#008000"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="400" height="300" fill="url(#x)"/><rect width="400" height="300" fill="url(#y)" style="mix-blend-mode:screen"/></svg>')}`;
const Lens = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden><filter id="pr-glass" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
    <feImage href={LENS} preserveAspectRatio="none" result="map" />
    {[['r', 76, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'], ['g', 64, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0'], ['b', 52, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0']].map(([k, s, m]) => [<feDisplacementMap key={`${k}d`} in="SourceGraphic" in2="map" scale={s} xChannelSelector="R" yChannelSelector="G" result={`${k}0`} />, <feColorMatrix key={`${k}m`} in={`${k}0`} values={String(m)} result={`${k}1`} />])}
    <feBlend in="r1" in2="g1" mode="screen" result="rg" /><feBlend in="rg" in2="b1" mode="screen" />
  </filter></svg>
);
const tabs = ['Shield', 'Network', 'Legion', 'Pricing'];

export default function Praetor() {
  const root = useRef<HTMLDivElement>(null), glass = useRef<HTMLCanvasElement>(null), pill = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0), [drawer, setDrawer] = useState(false);
  useReveal(root);
  useEffect(() => {
    mirror.paint = (src) => {
      const c = glass.current, card = c?.parentElement; if (!c || !card) return;
      const r = card.getBoundingClientRect(), s = src.getBoundingClientRect(); if (r.bottom < 0) return;
      const k = src.width / s.width, w = Math.round(r.width * k), h = Math.round(r.height * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      c.getContext('2d')!.drawImage(src, (r.left - s.left) * k, (r.top - s.top) * k, w, h, 0, 0, w, h);
    };
    return () => { mirror.paint = () => {}; };
  }, []);
  useEffect(() => { const b = pill.current?.querySelectorAll('button')[tab]; if (b) { pill.current!.style.setProperty('--x', `${b.offsetLeft}px`); pill.current!.style.setProperty('--w', `${b.offsetWidth}px`); } }, [tab]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && drawer) { e.preventDefault(); setDrawer(false); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [drawer]);
  return (
    <div className="praetor" ref={root}>
      <Lens />
      <header className="pr-head" data-ui><a href="#" className="logo"><Mark />Praetor</a>
        <div className="pr-pill" ref={pill}><i />{tabs.map((t, i) => <button key={t} aria-pressed={i === tab} onClick={() => { setTab(i); if (i) scrollToId('bull'); }}>{t}</button>)}</div>
        <button className="cta">Contact</button><button className="burger" aria-expanded={drawer} aria-label={drawer ? 'Close menu' : 'Open menu'} onClick={() => setDrawer(!drawer)}><i /><i /></button></header>
      <div className={`pr-drawer ${drawer ? 'open' : ''}`} inert={!drawer}>{tabs.map((t) => <button key={t} onClick={() => { setDrawer(false); scrollToId('bull'); }}>{t}</button>)}<button className="cta">Contact</button></div>
      <div className="pr-bg"><Scene still="praetor" setup={setupHero} maxDpr={1.75} label="An obsidian Roman helmet with a crimson plume, lit from behind through smoke" /></div>
      <section className="pr-hero" data-ui>
        <div><h1><span>Privacy kept</span><span>under oath,</span><span>under armour,</span><span>under guard.</span></h1><p>Praetor seals your connection inside a private tunnel and stands watch at both ends. No logs, no trace, no audience.</p></div>
        <aside>
          <div className="glass">{hasWebGL() ? <canvas ref={glass} aria-hidden /> : <img src={asset('stills/praetor.jpg')} alt="" />}<div><h2>The inner guard</h2><p>One switch raises the wall around every device you own.</p><button>Raise the shield</button></div></div>
          <div className="small"><div className="pic" style={{ backgroundImage: `url(${asset('stills/praetor.jpg')})` }} /><p><b>Cohort I</b>Five devices, one oath.</p></div>
        </aside>
      </section>
      <section className="pr-bull" id="bull"><Scene still="praetor-bull" setup={setupBull} maxDpr={1.5} label="An armoured black war-bull emerging from red smoke" /><Mark className="big" />
        <div className="copy" data-ui><h2 data-reveal>What charges at you<br />breaks here</h2><p data-reveal>Trackers, snoops and hostile networks meet the same wall of horn and iron.</p><button className="cta" data-reveal>Join the guard</button></div>
        <div className="cards" data-ui>{[['Sealed tunnel', 'Modern encryption from first packet to last.'], ['Silent watch', 'Nothing recorded, so nothing to surrender.'], ['Fast legion', 'The nearest gate opens first, every time.']].map(([t, b]) => <article key={t} data-reveal><h3>{t}</h3><p>{b}</p></article>)}</div>
        <div className="marquee" data-ui aria-hidden><div>{[0, 1].map((k) => <span key={k}>{'STAND FAST  ✦  LEAVE NO TRACE  ✦  HOLD THE LINE  ✦  SPEAK TO NO ONE  ✦  '.repeat(2)}</span>)}</div></div></section>
    </div>
  );
}
