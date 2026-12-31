import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, ExternalLink, Info, Monitor, Smartphone, Tablet, X } from 'lucide-react';
import { concepts, type Concept } from '../concepts/registry';
import { asset } from '../lib/env';
import { go, type useShortlist } from './state';

const sizes = { full: null, tablet: [820, 1180], phone: [390, 844] } as const;
type Size = keyof typeof sizes;

export function Stage({ concept: c, short, reduced, from }: { concept: Concept; short: ReturnType<typeof useShortlist>; reduced: boolean; from: 'hall' | 'list' }) {
  const frame = useRef<HTMLIFrameElement>(null), room = useRef<HTMLDivElement>(null), notesBtn = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(''), [notes, setNotes] = useState(false), [size, setSize] = useState<Size>('full'), [box, setBox] = useState({ w: 1, h: 1 });
  const i = concepts.indexOf(c), n = concepts.length, prev = concepts[(i + n - 1) % n], next = concepts[(i + 1) % n], saved = short.ids.includes(c.id);
  const q = new URLSearchParams(); q.set('c', c.id); if (reduced) q.set('motion', 'reduced'); if (new URLSearchParams(location.search).get('webgl') === 'off') q.set('webgl', 'off');
  const src = `${import.meta.env.BASE_URL}preview.html${q.size ? `?${q}` : ''}`, exit = () => go(from === 'list' ? '#/list' : '#/');
  const notesRef = useRef(notes); notesRef.current = notes;
  useEffect(() => {
    const out = () => { if (notesRef.current) { setNotes(false); notesBtn.current?.focus(); } else go(from === 'list' ? '#/list' : '#/'); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') out(); };
    const m = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'gallery:exit') out(); };
    addEventListener('keydown', k); addEventListener('message', m); return () => { removeEventListener('keydown', k); removeEventListener('message', m); };
  }, [from]);
  useEffect(() => { const el = room.current!; const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect(); }, []);
  // Wait for the concept's first painted frame, so the poster hands over without a flash.
  const onLoad = () => { const t0 = performance.now(), el = frame.current; const wait = () => { if (frame.current !== el || !el) return; let ok = true; try { ok = el.contentDocument?.documentElement.dataset.ready === '1'; } catch { /* treat as ready */ } if (ok || performance.now() - t0 > 6000) { setLoaded(src); el.contentWindow?.focus(); } else setTimeout(wait, 60); }; wait(); };
  const dim = sizes[size], k = dim ? Math.min(1, (box.w - 24) / dim[0], (box.h - 24) / dim[1]) : 1;
  return (
    <main className="stage" style={{ ['--wash' as string]: c.wash }}>
      <header className="bar"><button onClick={exit} className="back"><ArrowLeft size={18} /><span>{from === 'list' ? 'All concepts' : 'Museum'}</span></button>
        <div className="title"><button onClick={() => go(`#/c/${prev.id}`)} aria-label={`Previous: ${prev.name}`}><ArrowLeft size={17} /></button><h1><span>{c.n}. </span>{c.name}</h1><button onClick={() => go(`#/c/${next.id}`)} aria-label={`Next: ${next.name}`}><ArrowRight size={17} /></button></div>
        <div className="tools"><span className="sizes" role="group" aria-label="Preview size">{([['full', Monitor, 'Full width'], ['tablet', Tablet, 'Tablet width'], ['phone', Smartphone, 'Phone width']] as const).map(([s, Icon, l]) => <button key={s} aria-label={l} title={l} aria-pressed={size === s} onClick={() => setSize(s)}><Icon size={17} /></button>)}</span>
          <a className="own" href={src} target="_blank" rel="noreferrer" aria-label="Open preview in its own tab" title="Open in its own tab"><ExternalLink size={17} /></a>
          <button aria-pressed={saved} aria-label={saved ? 'Remove from shortlist' : 'Add to shortlist'} title="Shortlist" onClick={() => short.toggle(c.id)}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /></button>
          <button ref={notesBtn} aria-expanded={notes} aria-controls="notes" onClick={() => setNotes(!notes)} className="info"><Info size={17} /><span>Notes</span></button></div></header>
      <div className="room" ref={room}>
        <div className={`device ${size}`} style={dim ? { width: dim[0], height: dim[1], transform: `translate(-50%, -50%) scale(${k})` } : undefined}>
          <iframe key={src} ref={frame} src={src} title={`${c.name} preview`} onLoad={onLoad} /><div key={`${c.id}-cover`} className={`cover ${loaded === src ? 'gone' : ''}`} style={{ backgroundImage: `url(${asset(`posters/${c.id}.jpg`)})` }} /></div>
        {notes && <aside id="notes" className="notes" aria-label={`Notes on ${c.name}`}><button className="x" onClick={() => { setNotes(false); notesBtn.current?.focus(); }} aria-label="Close notes"><X size={19} /></button>
          <h2>{c.name}</h2><p className="kind">{c.kind}. “{c.tagline}”</p><h3>What this preview demonstrates</h3><p>{c.note}</p><h3>Try this</h3><ul>{c.tryThis.map((t) => <li key={t}>{t}</li>)}</ul><h3>{c.scenes.length > 1 ? 'Scenes in order' : 'Scene'}</h3><p>{c.scenes.join(', ')}</p>
          <h3>Type and palette</h3><p>{c.type}</p><span className="sw">{c.palette.map((p) => <span key={p}><i style={{ background: p }} />{p}</span>)}</span>
          {c.substitutes.length > 0 && <><h3>Substitutes and caveats</h3><ul>{c.substitutes.map((t) => <li key={t}>{t}</li>)}</ul></>}
          {c.sources && <><h3>Supplied sources</h3><ul>{c.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}</ul></>}<p className="fine">A concept preview, not a finished site.</p></aside>}
      </div>
    </main>
  );
}
