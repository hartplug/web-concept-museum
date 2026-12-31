import { StrictMode, Suspense, lazy, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { byId } from './concepts/registry';
import { reducedMotion, stillMode } from './lib/env';
import { stage } from './lib/scroll';
import './preview.css';

const loaders: Record<string, () => Promise<{ default: ComponentType }>> = {
  'vela-lab': () => import('./concepts/vela'),
  praetor: () => import('./concepts/praetor'),
  lucid: () => import('./concepts/lucid'),
  strata: () => import('./concepts/strata'),
  sable: () => import('./concepts/sable'),
  vessel: () => import('./concepts/vessel'),
  securify: () => import('./concepts/securify'),
  apex: () => import('./concepts/apex'),
  astra: () => import('./concepts/astra'),
  grass: () => import('./concepts/grass'),
  flow: () => import('./concepts/flow'),
};

const id = new URLSearchParams(location.search).get('c') ?? '';
const concept = byId(id);
document.title = concept ? `${concept.name}, concept preview` : 'Concept preview';
if (reducedMotion()) document.documentElement.classList.add('reduced');
if (stillMode) document.documentElement.classList.add('still');

window.addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'gallery:visibility') stage.visible = e.data.visible !== false;
});
if (parent !== window) {
  window.addEventListener('keydown', (e) => {
    // Overlays inside a concept (menus, drawers) call preventDefault to keep Escape for themselves.
    if (e.key === 'Escape' && !e.defaultPrevented) parent.postMessage({ type: 'gallery:exit' }, location.origin);
  });
}

const Preview = loaders[id] ? lazy(loaders[id]) : null;
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {Preview ? (
      <Suspense fallback={<div className="loading" role="status">Opening {concept?.name}</div>}>
        <Preview />
      </Suspense>
    ) : (
      <p className="loading">No concept with that name. Open the gallery to pick one.</p>
    )}
  </StrictMode>,
);
