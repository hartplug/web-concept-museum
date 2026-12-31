import { useCallback, useEffect, useState } from 'react';

export type Route = { view: 'hall' } | { view: 'list' } | { view: 'concept'; id: string };
export const parse = (hash: string): Route => { const m = hash.match(/^#\/c\/([\w-]+)/); return m ? { view: 'concept', id: m[1] } : hash.startsWith('#/list') ? { view: 'list' } : { view: 'hall' }; };
export const go = (hash: string) => { location.hash = hash; };
export function useRoute() { const [r, set] = useState(() => parse(location.hash)); useEffect(() => { const f = () => set(parse(location.hash)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []); return r; }

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode: keep it for this visit only */ } };

export function useShortlist() {
  const [ids, set] = useState<string[]>(() => { try { return JSON.parse(read('museum:shortlist') ?? '[]'); } catch { return []; } });
  const toggle = useCallback((id: string) => set((s) => { const n = s.includes(id) ? s.filter((x) => x !== id) : [...s, id]; write('museum:shortlist', JSON.stringify(n)); return n; }), []);
  return { ids, toggle };
}
const media = matchMedia('(prefers-reduced-motion: reduce)');
export function useMotion() {
  const [system, setSystem] = useState(media.matches), [off, setOff] = useState(() => read('museum:motion') === 'reduced' || new URLSearchParams(location.search).get('motion') === 'reduced');
  useEffect(() => { const f = () => setSystem(media.matches); media.addEventListener('change', f); return () => media.removeEventListener('change', f); }, []);
  return { reduced: system || off, system, toggle: () => setOff((o) => { write('museum:motion', o ? 'full' : 'reduced'); return !o; }) };
}
