import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { asset, hasWebGL, reducedMotion } from './env';
import { stage } from './scroll';

export interface SceneContext {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  /** Pointer in -1..1 (y up), already smoothed; `raw` is the latest event. */
  pointer: { x: number; y: number; rawX: number; rawY: number; active: number };
  reduced: boolean;
  compact: boolean;
}
export interface SceneHandle {
  frame(t: number, dt: number): void;
  resize?(width: number, height: number): void;
  dispose?(): void;
}
export type SceneSetup = (ctx: SceneContext) => SceneHandle;

interface Props {
  /** Name of the captured still in public/stills used until, or instead of, WebGL. */
  still: string;
  setup: SceneSetup;
  className?: string;
  alpha?: boolean;
  maxDpr?: number;
  label?: string;
}

/**
 * Owns one WebGL canvas: sizing, pointer, pausing off screen, context loss and
 * disposal. Falls back to a captured still when WebGL is unavailable.
 */
export function Scene({ still, setup, className = '', alpha = false, maxDpr = 2, label }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(!hasWebGL());

  useEffect(() => {
    if (failed || !wrap.current) {
      document.documentElement.dataset.ready = '1';
      return;
    }
    const host = wrap.current;
    const canvas = document.createElement('canvas');
    host.appendChild(canvas);
    let renderer: THREE.WebGLRenderer;
    let handle: SceneHandle;
    const pointer = { x: 0, y: 0, rawX: 0, rawY: 0, active: 0 };
    const compact = window.innerWidth < 768;
    const reduced = reducedMotion();
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !compact, alpha, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? Math.min(1.5, maxDpr) : maxDpr));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      handle = setup({ canvas, renderer, pointer, reduced, compact });
    } catch (error) {
      console.warn('Scene fallback:', error);
      canvas.remove();
      setFailed(true);
      return;
    }

    const size = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      handle.resize?.(w, h);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(host);

    let inside = false;
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.rawX = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.rawY = 1 - ((e.clientY - r.top) / r.height) * 2;
      inside = true;
    };
    const leave = () => (inside = false);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);

    let onScreen = true;
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { rootMargin: '80px' });
    io.observe(host);

    let id = 0;
    let last = performance.now();
    let elapsed = 0;
    let painted = false;
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!onScreen || !stage.visible) return;
      if (!reduced) elapsed += dt;
      const k = 1 - Math.exp(-dt * 6);
      pointer.x += (pointer.rawX - pointer.x) * k;
      pointer.y += (pointer.rawY - pointer.y) * k;
      pointer.active += ((inside ? 1 : 0) - pointer.active) * k;
      // Reduced motion holds the scene at a composed moment instead of t = 0.
      handle.frame(reduced ? 6 : elapsed, dt);
      if (!painted) {
        painted = true;
        host.classList.add('is-live');
        document.documentElement.dataset.ready = '1';
      }
    };
    id = requestAnimationFrame(loop);

    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(id);
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', lost);

    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('webglcontextlost', lost);
      handle.dispose?.();
      renderer.dispose();
      canvas.remove();
    };
  }, [failed, setup, alpha, maxDpr]);

  return (
    <div
      ref={wrap}
      className={`scene ${className} ${failed ? 'scene--still' : ''}`}
      style={failed ? { backgroundImage: `url(${asset(`stills/${still}.jpg`)})` } : undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

/** A light-box environment for reflections: no HDRI download needed. */
export function studioEnv(
  renderer: THREE.WebGLRenderer,
  lights: { pos: [number, number, number]; size: [number, number]; color: THREE.ColorRepresentation; power: number }[],
  ambient: THREE.ColorRepresentation = '#050505',
) {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: ambient, side: THREE.BackSide }));
  scene.add(room);
  for (const l of lights) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(l.color).multiplyScalar(l.power), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...l.size), mat);
    m.position.set(...l.pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.015);
  pmrem.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return target.texture;
}

export const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
`;

/** Full-screen shader quad. */
export function shaderQuad(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), material, mesh };
}
