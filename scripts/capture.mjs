/**
 * Regenerates every captured image from the live scenes:
 *   npm run dev          (in one terminal)
 *   npm run capture      (in another; add ids to limit it, e.g. `-- vessel apex`)
 * Uses your installed Chrome through playwright-core.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = process.env.BASE ?? 'http://127.0.0.1:5173/';
const only = process.argv.slice(2);
const pub = new URL('../public/', import.meta.url).pathname.replaceAll('%20', ' ');
for (const d of ['stills', 'posters', 'assets/lucid']) mkdirSync(pub + d, { recursive: true });

// Poster scroll position per concept: the frame that shows the idea best.
const posters = {
  'vela-lab': { wait: 14500 }, praetor: {}, lucid: {}, strata: { mouse: [0.66, 0.42] }, sable: {}, vessel: {}, securify: {},
  apex: { wait: 3500 }, astra: {}, grass: { wait: 3000 }, flow: { paint: true },
};
// name: [concept, scroll target (selector or fraction), crop selector]
const stills = {
  'vela-lab': ['vela-lab'], praetor: ['praetor'], 'praetor-bull': ['praetor', '.pr-bull'], lucid: ['lucid'], 'lucid-reveal': ['lucid', 'end:.lc-railpin'], 'lucid-water': ['lucid', 1], strata: ['strata'], sable: ['sable'],
  vessel: ['vessel'], securify: ['securify'], apex: ['apex'], grass: ['grass'], flow: ['flow'],
};

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const open = async (id, query = '', size = [1440, 900]) => {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  await page.goto(`${base}preview.html?c=${id}${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 40000 });
  return page;
};
const scrollTo = (page, target) => page.evaluate(async (t) => {
  const el = typeof t === 'string' && t.startsWith('end:') && document.querySelector(t.slice(4));
  const end = el ? el.getBoundingClientRect().bottom + scrollY - innerHeight - 4 : typeof t === 'string' ? document.querySelector(t).getBoundingClientRect().top + scrollY : (document.documentElement.scrollHeight - innerHeight) * t;
  for (let i = 1; i <= 24; i++) { scrollTo({ top: (end * i) / 24, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); }
}, target);
const pool = async (jobs, n = 3) => { const q = [...jobs]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()(); })); };
const paint = async (p) => { for (let i = 0; i < 90; i++) { const a = i / 11; await p.mouse.move(820 + Math.cos(a) * (180 + i * 4), 430 + Math.sin(a * 1.4) * 280, { steps: 2 }); } };
const want = (id) => !only.length || only.includes(id);

// 1. Assets that other scenes need first.
if (want('lucid')) {
  const p = await open('lucid', '&bake'); const rings = await p.evaluate(async () => { while (!window.__bake) await new Promise((r) => setTimeout(r, 100)); return window.__bake; });
  Object.values(rings).forEach((d, i) => writeFileSync(`${pub}assets/lucid/ring${i + 1}.png`, Buffer.from(d.split(',')[1], 'base64'))); await p.close();
  const m = await open('lucid', '&still'); await m.evaluate(async () => { const h = document.querySelector('.lc-hero'); const y = h.offsetHeight - innerHeight; for (let i = 1; i <= 20; i++) { scrollTo({ top: (y * i) / 20 - 2, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); } }); await m.waitForTimeout(1500);
  await m.screenshot({ path: `${pub}assets/lucid/macro.jpg`, type: 'jpeg', quality: 86 }); await m.close(); console.log('lucid assets');
}
if (want('vessel')) { const p = await open('vessel', '&still', [1500, 1500]); await p.waitForTimeout(1500); await p.screenshot({ path: `${pub}stills/vessel-detail.jpg`, type: 'jpeg', quality: 84, clip: { x: 850, y: 330, width: 640, height: 768 } }); await p.close(); }

// 2. Fallback stills: the scene alone, no interface.
await pool(Object.entries(stills).filter(([, [id]]) => want(id)).map(([name, [id, at]]) => async () => {
  const p = await open(id, '&still'); if (at !== undefined) await scrollTo(p, at); await p.addStyleTag({ content: 'body *{visibility:hidden!important}.scene,.scene *,video{visibility:visible!important}' });
  if (id === 'flow') await paint(p); await p.waitForTimeout(id === 'flow' ? 400 : 1800); await p.screenshot({ path: `${pub}stills/${name}.jpg`, type: 'jpeg', quality: 80 }); await p.close(); console.log('still', name);
}));

// 3. Posters for the museum and the list.
await pool(Object.entries(posters).filter(([id]) => want(id)).map(([id, o]) => async () => {
  const p = await open(id); await p.waitForTimeout(o.wait ?? 2200); if (o.at) { await scrollTo(p, o.at); await p.waitForTimeout(1200); }
  if (o.mouse) { await p.mouse.move(200, 200); await p.mouse.move(1440 * o.mouse[0], 900 * o.mouse[1], { steps: 12 }); await p.waitForTimeout(1500); }
  if (o.paint) { await paint(p); await p.waitForTimeout(500); }
  await p.screenshot({ path: `${pub}posters/${id}.jpg`, type: 'jpeg', quality: 84 }); await p.close(); console.log('poster', id);
}));
await browser.close();
