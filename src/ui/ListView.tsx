import { useState } from 'react';
import { Bookmark, Box } from 'lucide-react';
import { concepts } from '../concepts/registry';
import { asset } from '../lib/env';
import { go, type useShortlist } from './state';

export function ListView({ short, hallOk, missing, onHall }: { short: ReturnType<typeof useShortlist>; hallOk: boolean; missing: boolean; onHall: (i?: number) => void }) {
  const [only, setOnly] = useState(false); const shown = only ? concepts.filter((c) => short.ids.includes(c.id)) : concepts;
  return (
    <main className="list">
      <header><h1>Museum of Web Concepts</h1><div className="tools">{hallOk && <button onClick={() => onHall()}><Box size={17} /><span>3D museum</span></button>}<button aria-pressed={only} onClick={() => setOnly(!only)}><Bookmark size={17} fill={only ? 'currentColor' : 'none'} /><span>Shortlist ({short.ids.length})</span></button></div></header>
      {!hallOk && <p className="notice" role="status">This browser can’t show the 3D museum, so you’re seeing the list. Previews that rely on WebGL show a still image of the scene.</p>}
      {missing && <p className="notice" role="status">There’s no concept at that address. Pick one below.</p>}
      <p className="lede">Seventeen landing-page ideas, each a working preview and none a finished site. Open them, shortlist the ones worth building, then compare.</p>
      {shown.length === 0 && <p className="empty">Nothing shortlisted yet. Use the bookmark on any concept to keep it here. <button onClick={() => setOnly(false)}>Show all concepts</button></p>}
      <ul>{shown.map((c) => { const saved = short.ids.includes(c.id); return (
        <li key={c.id}><a className="pic" href={`#/c/${c.id}`} tabIndex={-1} aria-hidden="true"><img src={asset(`posters/${c.id}.jpg`)} alt="" loading="lazy" width="1280" height="800" /></a>
          <div className="row"><h2><a href={`#/c/${c.id}`}>{c.name}</a></h2><button className="mark" aria-pressed={saved} aria-label={`Shortlist ${c.name}`} onClick={() => short.toggle(c.id)}><Bookmark size={19} fill={saved ? 'currentColor' : 'none'} /></button></div>
          <p className="kind">{c.n}. {c.kind}</p><p className="note">{c.note}</p>
          <div className="foot"><span className="sw" aria-label={`Palette ${c.palette.join(', ')}`} role="img">{c.palette.map((p) => <i key={p} style={{ background: p }} />)}</span><span>{c.type}</span></div>
          <div className="acts"><button className="solid" onClick={() => go(`#/c/${c.id}`)}>Open preview</button>{hallOk && <button onClick={() => onHall(concepts.indexOf(c))}>Find in museum</button>}</div></li>); })}</ul>
    </main>
  );
}
