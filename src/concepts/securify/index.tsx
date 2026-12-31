import { useEffect, useRef } from 'react';
import '@fontsource-variable/readex-pro';
import '@fontsource/instrument-serif/400-italic.css';
import './style.css';
import { reducedMotion } from '../../lib/env';
import { Scene } from '../../lib/scene';
import { pinProgress, scrollToId, useFrame, useReveal } from '../../lib/scroll';
import { easeOut, lerp, seg, sseg } from '../../lib/math';
import { chapter, setupFigure } from './figure';

const Logo = () => <svg viewBox="0 0 256 256" width="20" height="20" fill="#fff" aria-hidden><path d="M128 192v64H64.5L32 223 0 192v-64h64ZM256 192v64h-63.5L160 223l-32-31v-64h64ZM128 64v64H64.5L32 95 0 64V0h64ZM256 64v64h-63.5L160 95l-32-31V0h64Z" /></svg>;

function Count({ to, pre = '', suf = '', dec = 0 }: { to: number; pre?: string; suf?: string; dec?: number }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!; const set = (v: number) => (el.textContent = `${pre}${v.toFixed(dec)}${suf}`);
    if (reducedMotion()) { set(to); return; }
    set(0); let id = 0;
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (!e.isIntersecting) { set(0); return; } const t0 = performance.now(); const run = (n: number) => { const k = Math.min(1, (n - t0) / 1600); set(to * easeOut(k)); if (k < 1) id = requestAnimationFrame(run); }; id = requestAnimationFrame(run); }, { threshold: 0.4 });
    io.observe(el); return () => { io.disconnect(); cancelAnimationFrame(id); };
  }, [to, pre, suf, dec]);
  return <b ref={ref} />;
}

export default function Securify() {
  const root = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null), ui = useRef<HTMLElement>(null), eased = useRef(0);
  useReveal(root);
  useFrame((_, dt) => {
    const el = ui.current; if (!el || !pin.current) return;
    const goal = pinProgress(pin.current); eased.current += (goal - eased.current) * (reducedMotion() ? 1 : 1 - Math.exp(-dt * 6)); const p = eased.current; chapter.p = p;
    const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!; const set = (s: string, o: number, tr = '') => { const n = q(s); n.style.opacity = o.toFixed(3); n.style.transform = tr; n.style.visibility = o < 0.01 ? 'hidden' : 'visible'; };
    const out = sseg(p, 0.2, 0.3);
    set('.w1', 1 - out, `translateX(${-110 * out}%)`); set('.w2', 1 - out, `translateX(${110 * out}%)`); set('.w3', 1 - out, `translateX(${-110 * out}%)`); set('.extras', 1 - out, `translateY(${-14 * out}px)`);
    const scan = seg(p, 0.3, 0.38); set('.scanline', scan > 0 && scan < 1 ? Math.sin(scan * Math.PI) : 0, `translateY(${scan * 100}vh)`);
    const inn = sseg(p, 0.34, 0.45), gone = sseg(p, 0.56, 0.62);
    set('.vault', inn * (1 - gone), `translateY(${-50 * gone}px)`);
    el.querySelectorAll<HTMLElement>('.vw > span').forEach((w, i) => { const k = sseg(p, 0.34 + i * 0.02, 0.42 + i * 0.02); w.style.transform = `translateY(${110 * (1 - k)}%)`; });
    set('.ring', 0.85 * inn * (1 - gone), `translate(-50%, -50%) scale(${lerp(0.7, 1, inn) + 0.5 * gone})`); q('.vault hr').style.transform = `scaleX(${inn})`;
    const fin = sseg(p, 0.66, 0.8); set('.aurora', sseg(p, 0.62, 0.74)); set('.final', fin, `translateY(${40 * (1 - fin)}px)`); q('.final hr').style.transform = `scaleX(${sseg(p, 0.7, 0.84)})`;
    el.style.setProperty('--p', String(p)); el.dataset.phase = p < 0.32 ? '1' : p < 0.62 ? '2' : '3';
  });
  return (
    <div className="securify" ref={root}>
      <div className="sc-pin" ref={pin}><section className="sc-hero" ref={ui} data-phase="1">
        <Scene still="securify" setup={setupFigure} label="Chrome figure lit by electric violet veins" />
        <div className="aurora" /><div className="ring" /><div className="scanline" />
        <div data-ui>
          <nav className="sc-nav"><a className="pill" href="#"><Logo />securify</a><div className="pill mid">{['platform', 'solutions', 'company', 'support'].map((l) => <a key={l} href="#layers" onClick={(e) => { e.preventDefault(); scrollToId('layers'); }}>{l}</a>)}</div><button>get started</button></nav>
          <h1><span className="w1">protect</span><span className="w2">your</span><span className="w3">crypto</span></h1>
          <div className="extras"><p className="desc">we guard your wallet with utmost care, empowering you with self-custody on every chain</p>
            <div className="st a"><i /><b>+65k</b><span>wallets secured</span></div><div className="st b"><b>+$1.5b</b><i /><span>on-chain value protected</span></div><div className="st c"><i /><b>+300k</b><span>transactions signed</span></div></div>
          <div className="vault"><h2>{['the', 'vault', 'is', 'alive.'].map((w) => <span className="vw" key={w}><span className={w === 'alive.' ? 'hot' : ''}>{w}</span></span>)}</h2><hr /><p>keys that split, move and re-form before anyone can follow them.</p></div>
          <div className="final"><h2>self-custody, <em>on every chain.</em></h2><hr /><p>nobody holds your keys but you. not even us.</p></div>
          <div className="stage-pill"><span>stage</span><b><u>01</u><u>02</u><u>03</u></b><i /><em>protect</em><em>vault</em><em>custody</em></div>
        </div>
      </section></div>
      <section className="sc-layers" id="layers"><h2 data-reveal>layers of defense</h2><div>{[['split keys', 'no single device ever holds a complete key. lose one and nothing is lost.'], ['live policy', 'every signature is checked against rules you set, before it leaves your hands.'], ['quiet watch', 'unusual requests pause themselves and wait for you to look twice.']].map(([t, b], i) => <article key={t} data-reveal style={{ transitionDelay: `${i * 0.08}s` }}><span>0{i + 1}</span><h3>{t}</h3><p>{b}</p></article>)}</div></section>
      <section className="sc-nums"><h2 data-reveal>numbers that matter</h2><div>{[<Count to={65} pre="+" suf="k" />, <Count to={1.5} pre="+$" suf="b" dec={1} />, <Count to={300} pre="+" suf="k" />, <Count to={99.999} suf="%" dec={3} />].map((c, i) => <div key={i} data-reveal>{c}<span>{['wallets secured', 'value protected', 'transactions signed', 'uptime'][i]}</span></div>)}</div></section>
      <section className="sc-cta"><h2 data-reveal>hold your own <em>keys</em></h2><p data-reveal>set up a vault in the time it takes to read this page.</p><button data-reveal>get started</button></section>
      <footer className="sc-foot"><div className="floor" /><div className="in">
        <span className="up"><i />all systems, 99.999% uptime</span><p className="glitch" data-t="securify">securify</p>
        <div className="cols"><p>a vault for people who would rather not think about vaults.</p>{[['platform', ['vaults', 'policies', 'recovery']], ['company', ['about', 'research', 'careers']], ['connect', ['docs', 'status', 'contact']]].map(([h, l]) => <div key={h as string}><h3>{h}</h3>{(l as string[]).map((x) => <a href="#layers" key={x}>{x}</a>)}</div>)}</div>
        <div className="bot"><span>© 2026 securify</span><span>privacy, terms</span><span className="gps">37.7749° N · 122.4194° W</span></div></div></footer>
    </div>
  );
}
