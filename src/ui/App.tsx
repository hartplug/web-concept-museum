import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, LayoutGrid, Maximize2, Minimize2, Pause, Play } from 'lucide-react';
import { concepts } from '../concepts/registry';
import type { Hall } from '../hall/engine';
import { hasWebGL } from '../lib/env';
import { ListView } from './ListView';
import { Stage } from './Stage';
import { go, useMotion, useRoute, useShortlist } from './state';

const indexOf = (id: string) => Math.max(0, concepts.findIndex((c) => c.id === id));

export function App() {
  const route = useRoute(), short = useShortlist(), motion = useMotion();
  const [active, setActive] = useState(() => (route.view === 'concept' ? indexOf(route.id) : 0));
  const [hallOk, setHallOk] = useState(hasWebGL), [wide, setWide] = useState(false), [ready, setReady] = useState(false), [leaving, setLeaving] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), hall = useRef<Hall | null>(null), diving = useRef(false), lastView = useRef<'hall' | 'list'>(route.view === 'list' ? 'list' : 'hall');
  const known = route.view === 'concept' && concepts.some((c) => c.id === route.id), open = known ? concepts[indexOf((route as { id: string }).id)] : null;
  const showList = !open && (route.view !== 'hall' || !hallOk), inHall = !open && !showList, c = concepts[active];
  if (!open) lastView.current = showList ? 'list' : 'hall';
  const start = useRef(active), motionStart = useRef(motion.reduced), openAtStart = useRef(route.view !== 'hall');

  const enter = useCallback((i: number) => { if (diving.current) return; diving.current = true; setLeaving(true); const h = hall.current; const done = () => { diving.current = false; setLeaving(false); go(`#/c/${concepts[i].id}`); }; if (h) void h.dive().then(done); else done(); }, []);

  // The hall loads on demand, so the list view and direct links stay light.
  const wantHall = hallOk && (inHall || ready);
  useEffect(() => {
    if (!wantHall || !canvas.current) return; let dead = false;
    void import('../hall/engine').then(({ createHall }) => {
      if (dead) return;
      try { hall.current = createHall(canvas.current!, { concepts, start: start.current, reduced: motionStart.current, intro: !openAtStart.current, onActive: setActive, onEnter: enter, onFail: () => setHallOk(false) }); setReady(true); }
      catch (e) { console.warn('3D hall unavailable:', e); setHallOk(false); }
    });
    return () => { dead = true; hall.current?.dispose(); hall.current = null; };
  }, [wantHall, enter]);
  useEffect(() => { hall.current?.setReduced(motion.reduced); motionStart.current = motion.reduced; }, [motion.reduced]);
  useEffect(() => { start.current = active; }, [active]);
  useEffect(() => { hall.current?.setWide(wide); }, [wide, ready]);
  useEffect(() => { hall.current?.setRunning(inHall); }, [inHall, ready]);
  const wasOpen = useRef(!!open);
  useEffect(() => {
    if (open) { const i = concepts.indexOf(open); setActive(i); hall.current?.goTo(i); }
    else if (wasOpen.current && inHall) hall.current?.surface();
    wasOpen.current = !!open;
  }, [open, inHall]);
  useEffect(() => { document.title = open ? `${open.name}, Museum of Web Concepts` : 'Museum of Web Concepts'; }, [open]);
  const move = (d: number) => hall.current?.step(d), pick = (i: number) => hall.current?.goTo(i);

  useEffect(() => {
    if (!inHall) return;
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || diving.current) return; const onControl = (e.target as HTMLElement).closest?.('button, a, input');
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(-1); else if (e.key === 'Home') pick(0); else if (e.key === 'End') pick(concepts.length - 1);
      else if (e.key === 'Enter' && !onControl) enter(active); else if (e.key === 'l' || e.key === 'L') go('#/list'); else if (e.key === 'w' || e.key === 'W') setWide((x) => !x); else if (e.key === 's' || e.key === 'S') short.toggle(concepts[active].id); else if (e.key === 'Escape' && wide) setWide(false); else return;
      e.preventDefault();
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [inHall, active, enter, wide, short]);

  const saved = short.ids.includes(c.id);
  return (
    <div className={`app ${motion.reduced ? 'reduced' : ''}`}>
      {hallOk && <canvas ref={canvas} className="hall" aria-hidden="true" />}
      {inHall && <main className={`hall-ui ${leaving ? 'leaving' : ''}`}>
        <header className="top"><h1>Museum of Web Concepts</h1><div className="tools">
          <button onClick={() => go('#/list')}><LayoutGrid size={17} /><span>List view</span></button>
          <button onClick={() => setWide(!wide)} aria-pressed={wide}>{wide ? <Maximize2 size={17} /> : <Minimize2 size={17} />}<span>{wide ? 'Step closer' : 'Step back'}</span></button>
          <button onClick={motion.toggle} aria-pressed={motion.reduced} disabled={motion.system} title={motion.system ? 'Your system asks for reduced motion' : undefined}>{motion.reduced ? <Play size={17} /> : <Pause size={17} />}<span>{motion.reduced ? 'Motion off' : 'Motion on'}</span></button></div></header>
        <section className="placard" aria-labelledby="pl-name" key={c.id}>
          <p className="num">{c.n} of {concepts.length}</p><h2 id="pl-name">{c.name}</h2><p className="kind">{c.kind}</p>
          <p className="note">{c.note}</p>
          <div className="acts"><button className="solid" onClick={() => enter(active)}>Enter preview</button><button className="mark" aria-pressed={saved} onClick={() => short.toggle(c.id)}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Shortlisted' : 'Shortlist'}</button></div></section>
        <nav className="walk" aria-label="Concepts"><button className="arrow" onClick={() => move(-1)} aria-label="Previous concept"><ArrowLeft size={20} /></button>
          <ol>{concepts.map((x, i) => <li key={x.id}><button aria-label={`${x.n}. ${x.name}`} aria-current={i === active} data-name={x.name} className={short.ids.includes(x.id) ? 'saved' : ''} onClick={() => pick(i)}>{x.n}</button></li>)}</ol>
          <button className="count" onClick={() => go('#/list')}>{c.n} of {concepts.length}<span>See all</span></button>
          <button className="arrow" onClick={() => move(1)} aria-label="Next concept"><ArrowRight size={20} /></button></nav>
        <p className="hint">Drag, scroll or use the arrow keys to walk. Press Enter to go in.</p>
        <p className="sr" aria-live="polite">{c.name}, {c.kind}, {c.n} of {concepts.length}</p>
      </main>}
      {showList && <ListView short={short} hallOk={hallOk} missing={route.view === 'concept' && !known} onHall={(i) => { if (i !== undefined) { setActive(i); start.current = i; hall.current?.goTo(i); } go('#/'); }} />}
      {open && <Stage concept={open} short={short} reduced={motion.reduced} from={lastView.current} />}
    </div>
  );
}
