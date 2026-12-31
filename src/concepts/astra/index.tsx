import { useEffect, useRef, useState } from 'react';
import '@fontsource/viaoda-libre';
import '@fontsource/imprima';
import './style.css';
import { reducedMotion } from '../../lib/env';
import { pinProgress, scrollToId, useFrame } from '../../lib/scroll';
import { easeOut, lerp, seg, sseg } from '../../lib/math';
import { paintCard, paintClouds, paintCurtain, paintPortal, paintWorld } from './paint';

const Paint = ({ make, className }: { make: () => HTMLCanvasElement; className?: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const c = make(); ref.current!.appendChild(c); return () => c.remove(); }, [make]);
  return <div ref={ref} className={className} aria-hidden />;
};
const reel = [['The Hollow', 'Where the first light pooled'], ['Lantern Grove', 'Crystals that hum at dusk'], ['Cloudfall', 'The floor that is not a floor']];
const arc = ['Amethyst', 'Rosewater', 'Skyglass', 'Apricot', 'Seafoam', 'Orchid', 'Honey', 'Iris', 'Coral'];
const card = (i: number) => () => paintCard(i);
const reelArt = [card(10), card(7), card(2)], arcArt = arc.map((_, i) => card(i));

export default function Astra() {
  const pin = useRef<HTMLDivElement>(null), st = useRef<HTMLDivElement>(null), m = useRef({ x: 0, y: 0, tx: 0, ty: 0, p: 0 });
  const [active, setActive] = useState(0), [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); document.documentElement.dataset.ready = '1'; const f = (e: PointerEvent) => { m.current.tx = (e.clientX / innerWidth) * 2 - 1; m.current.ty = (e.clientY / innerHeight) * 2 - 1; }; addEventListener('pointermove', f, { passive: true }); const id = reducedMotion() ? 0 : setInterval(() => setActive((a) => (a + 1) % 3), 3800); return () => { removeEventListener('pointermove', f); clearInterval(id); }; }, []);
  useFrame((_, dt) => {
    const s = m.current, el = st.current; if (!el || !pin.current) return; const still = reducedMotion(), k = still ? 1 : 1 - Math.exp(-dt * 5);
    if (!still) { s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; } s.p += (pinProgress(pin.current) - s.p) * k; const p = s.p;
    const q = (c: string) => el.querySelector<HTMLElement>(c)!, par = (n: number) => `translate(${(-s.x * n).toFixed(1)}px, ${(-s.y * n * 0.6).toFixed(1)}px)`;
    q('.world').style.transform = `${par(8)} scale(${lerp(1.04, 1.18, p)})`; q('.clouds').style.transform = `${par(16)} scale(${lerp(1, 1.4, sseg(p, 0, 0.9))})`;
    const z = sseg(p, 0.04, 0.52), po = q('.portal'); po.style.transform = `${par(24)} scale(${Math.pow(7.5, z).toFixed(3)})`; po.style.opacity = String(1 - sseg(p, 0.38, 0.52)); po.style.visibility = p > 0.53 ? 'hidden' : 'visible';
    const open = (innerWidth < 768 ? 80 : 12) + sseg(p, 0, 0.4) * (innerWidth < 768 ? 25 : 88); q('.cl').style.setProperty('--o', `${-open}%`); q('.cr').style.setProperty('--o', `${-open}%`); q('.cl').style.translate = q('.cr').style.translate = `${-s.x * 42}px ${-s.y * 20}px`;
    const a = 1 - sseg(p, 0.07, 0.2), one = q('.one'); one.style.opacity = String(a); one.style.visibility = a < 0.02 ? 'hidden' : 'visible'; one.style.transform = `translateY(${-60 * (1 - a)}px)`;
    const b = sseg(p, 0.5, 0.62), up = sseg(p, 0.68, 0.86), two = q('.two'); two.style.opacity = String(b); two.style.visibility = b < 0.02 ? 'hidden' : 'visible'; two.style.transform = `translateY(${lerp(50, 0, b) - up * innerHeight * 0.17}px) scale(${lerp(1, 0.82, up)})`;
    const spread = innerWidth < 768 ? 13 : 11.5; el.querySelectorAll<HTMLElement>('.arc > div').forEach((c, i) => { const e = easeOut(seg(p, 0.7 + i * 0.012, 0.9 + i * 0.012)); c.style.transform = `rotate(${lerp(-120, (i - 4) * spread, e)}deg)`; c.style.opacity = String(seg(e, 0, 0.25)); });
  });
  return (
    <div className="astra"><div className="as-pin" ref={pin}><div className="as-stage" ref={st}>
      <Paint make={paintWorld} className="layer world" /><Paint make={paintClouds} className="clouds" /><Paint make={paintPortal} className="portal" />
      <Paint make={paintCurtain} className={`curtain cl ${ready ? 'on' : ''}`} /><Paint make={paintCurtain} className={`curtain cr ${ready ? 'on' : ''}`} /><div className="dusk" />
      <header data-ui><a href="#">Astra</a><nav>{['Realms', 'Atlas', 'Passage'].map((l) => <a key={l} href="#">{l}</a>)}</nav></header>
      <div className="one" data-ui><h1><span>FALL <i>›</i> INTO</span>ASTRA</h1>
        <div className="reel">{reel.map(([t, s], i) => <button key={t} className={i === active ? 'on' : ''} onClick={() => setActive(i)} aria-pressed={i === active}><Paint make={reelArt[i]} /><span><b>{t}</b>{s}</span></button>)}<div className="dots" aria-hidden>{reel.map((_, i) => <i key={i} className={i === active ? 'on' : ''} />)}</div></div>
        <button className="cue" onClick={() => scrollToId('as-land')}>Descend</button></div>
      <div className="two" data-ui><h2>The forest grows downward, and so do you</h2><button>Enter the passage</button></div>
      <div className="arc" data-ui>{arc.map((n, i) => <div key={n}><article><Paint make={arcArt[i]} /><span>{n}</span></article></div>)}</div>
    </div><div id="as-land" /></div></div>
  );
}
