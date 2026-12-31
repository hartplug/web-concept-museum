const query = new URLSearchParams(location.search);

/** Resolve a file in public/ whatever folder the build is served from. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const media = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => query.get('motion') === 'reduced' || media.matches;

/** Capture mode: show only the rendered scene so it can be saved as a fallback still. */
export const stillMode = query.has('still');

let webgl: boolean | undefined;
export function hasWebGL() {
  if (query.get('webgl') === 'off') return false;
  if (webgl === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      webgl = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

export const isCompact = () => window.innerWidth < 768;
