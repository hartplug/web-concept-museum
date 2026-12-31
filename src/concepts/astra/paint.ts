import { clamp, lerp, seeded, smooth } from '../../lib/math';

type C = CanvasRenderingContext2D;
const make = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, x: c.getContext('2d')! }; };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
const rgba = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** Value noise with octaves, enough for painterly cloud. */
function noise(seed: number) {
  const r = seeded(seed), g = Float32Array.from({ length: 65536 }, r);
  const at = (x: number, y: number) => g[((y & 255) << 8) | (x & 255)];
  const n = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = smooth(x - i), h = smooth(y - j); return lerp(lerp(at(i, j), at(i + 1, j), f), lerp(at(i, j + 1), at(i + 1, j + 1), f), h); };
  return (x: number, y: number) => n(x, y) * 0.5 + n(x * 2.1, y * 2.1) * 0.26 + n(x * 4.3, y * 4.3) * 0.14 + n(x * 8.9, y * 8.9) * 0.1;
}

/** One faceted crystal growing from (px, py) along `angle`. */
function shard(x: C, px: number, py: number, len: number, w: number, angle: number, dark: number[], lit: number[], glow: number, alpha = 1) {
  x.save(); x.translate(px, py); x.rotate(angle); x.globalAlpha = alpha;
  const tip = len, sh = len * (0.74 + (w % 7) * 0.02), k = w * 0.18;
  const face = (pts: number[][], a: number[], b: number[]) => { const g = x.createLinearGradient(0, 0, len, 0); g.addColorStop(0, rgba(a)); g.addColorStop(0.7, rgba(mix(a, b, 0.6))); g.addColorStop(1, rgba(b)); x.fillStyle = g; x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.closePath(); x.fill(); };
  face([[0, -w], [sh, -w * 0.8], [tip, 0], [sh * 0.97, -k], [0, -k]], mix(dark, lit, 0.22), mix(lit, [255, 255, 255], 0.25));
  face([[0, -k], [sh * 0.97, -k], [tip, 0], [sh * 0.95, w * 0.42], [0, w * 0.45]], mix(dark, lit, 0.05), lit);
  face([[0, w * 0.45], [sh * 0.95, w * 0.42], [tip, 0], [sh, w * 0.82], [0, w]], dark, mix(dark, lit, 0.45));
  x.strokeStyle = rgba(mix(lit, [255, 255, 255], 0.7), 0.35 + glow * 0.5); x.lineWidth = Math.max(0.7, w * 0.03);
  x.beginPath(); x.moveTo(0, -k); x.lineTo(sh * 0.97, -k); x.lineTo(tip, 0); x.moveTo(sh, -w * 0.8); x.lineTo(tip, 0); x.lineTo(sh * 0.95, w * 0.42); x.stroke();
  x.restore();
}

export function paintWorld(w = 1600, h = 1000) {
  const { c, x } = make(w, h), sw = 480, shh = 300, small = make(sw, shh), im = small.x.createImageData(sw, shh), n = noise(5);
  const stops: [number, number[]][] = [[0, [28, 12, 62]], [0.3, [84, 48, 158]], [0.55, [168, 126, 226]], [0.72, [238, 200, 240]], [0.84, [255, 226, 226]], [1, [206, 168, 232]]];
  for (let j = 0; j < shh; j++) for (let i = 0; i < sw; i++) {
    const v = j / shh; let k = 0; while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
    let col = mix(stops[k][1], stops[k + 1][1], clamp((v - stops[k][0]) / (stops[k + 1][0] - stops[k][0])));
    const u = i / sw, d = n(u * 5 + 3, v * 11 + n(u * 7, v * 9) * 1.6), cloud = smooth(clamp((d - 0.5 + (v - 0.45) * 0.36) * 4.4)) * smooth(clamp((v - 0.12) * 2.4));
    const under = clamp((n(u * 5 + 3, v * 11 + 0.35 + n(u * 7, v * 9) * 1.6) - d) * 5 + 0.5); col = mix(col, mix([150, 104, 214], [255, 240, 248], under), cloud * 0.88);
    const sun = Math.exp(-((u - 0.5) ** 2 * 26 + (v - 0.7) ** 2 * 34)); col = mix(col, [255, 246, 236], sun * 0.75);
    const o = (j * sw + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255;
  }
  small.x.putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(small.c, 0, 0, w, h);
  const r = seeded(12); x.fillStyle = '#fff'; for (let i = 0; i < 260; i++) { const y = r() ** 1.8 * h * 0.42; x.globalAlpha = (1 - y / (h * 0.45)) * r(); x.beginPath(); x.arc(r() * w, y, r() * 1.7 + 0.3, 0, 7); x.fill(); } x.globalAlpha = 1;
  // Far spires fade into haze, near spires hold their colour
  for (const [count, base, size, haze] of [[34, 0.8, 0.2, 0.75], [22, 0.88, 0.32, 0.42]] as const) for (let i = 0; i < count; i++) { const u = r(), edge = Math.abs(u - 0.5) * 2, len = h * size * (0.35 + edge * 0.95) * (0.6 + r() * 0.6); shard(x, u * w, h * base + r() * 30, len, len * (0.07 + r() * 0.06), -Math.PI / 2 + (r() - 0.5) * 0.3, mix([70, 34, 130], [226, 190, 244], haze), mix([178, 128, 250], [255, 236, 250], haze), 0.3, 0.92); }
  return c;
}

export function paintClouds(w = 1600, h = 620) {
  const { c, x } = make(w, h), r = seeded(41);
  for (let layer = 0; layer < 4; layer++) for (let i = 0; i < 84; i++) {
    const u = r(), y = h * (0.42 + layer * 0.15) + Math.sin(u * 9 + layer * 2) * h * 0.08 + r() * 40, R = 46 + r() * 120, g = x.createRadialGradient(u * w - R * 0.2, y - R * 0.45, R * 0.05, u * w, y, R), top = mix([255, 246, 252], [214, 178, 246], layer / 3.4), low = mix([206, 162, 240], [104, 62, 176], layer / 3);
    g.addColorStop(0, rgba(top, 0.72)); g.addColorStop(0.5, rgba(mix(top, low, 0.55), 0.42)); g.addColorStop(1, rgba(low, 0)); x.fillStyle = g; x.beginPath(); x.arc(u * w, y, R, 0, 7); x.fill();
  }
  const f = x.createLinearGradient(0, h * 0.7, 0, h); f.addColorStop(0, 'rgba(84,46,152,0)'); f.addColorStop(1, 'rgba(66,32,126,.95)'); x.fillStyle = f; x.fillRect(0, 0, w, h); return c;
}

/** Cavern wall with a round opening in the exact centre. */
export function paintPortal(size = 2000) {
  const { c, x } = make(size, size), r = seeded(77), m = size / 2, R = size * 0.135, n = noise(9);
  const small = make(400, 400), im = small.x.createImageData(400, 400);
  for (let j = 0; j < 400; j++) for (let i = 0; i < 400; i++) { const dx = (i - 200) / 200, dy = (j - 200) / 200, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), v = n(d * 9 + 20, a * 3 + 20) * 0.6 + n(i / 22, j / 22) * 0.4, l = Math.exp(-(d - 0.27) * 4.2), col = mix([13, 7, 24], [120, 66, 202], clamp(l * (0.2 + v * 0.9))); const o = (j * 400 + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; }
  small.x.putImageData(im, 0, 0); x.drawImage(small.c, 0, 0, size, size);
  // Outer rings first, so inner crystals overlap them and point at the light
  for (let ring = 6; ring >= 0; ring--) { const count = 26 + ring * 9, near = 1 - ring / 6.5; for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2 + r() * 0.2 + ring, len = size * (0.075 + r() * 0.085) * (1 + ring * 0.13), dist = R * 1.02 + ring * size * 0.055 + len * (0.86 + r() * 0.22), px = m + Math.cos(a) * dist, py = m + Math.sin(a) * dist, lit = mix([74, 40, 134], [216, 178, 255], near * (0.7 + r() * 0.3)); shard(x, px, py, len, len * (0.12 + r() * 0.11), a + Math.PI + (r() - 0.5) * 0.7, mix([12, 6, 26], [58, 26, 112], near), lit, near * 0.8); } }
  x.globalCompositeOperation = 'destination-out'; const cut = x.createRadialGradient(m, m, R * 0.95, m, m, R * 1.01); cut.addColorStop(0, '#000'); cut.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = cut; x.beginPath(); x.arc(m, m, R * 1.01, 0, 7); x.fill();
  x.globalCompositeOperation = 'lighter'; for (const [lw, a] of [[60, 0.05], [26, 0.1], [9, 0.24], [2.5, 0.9]]) { x.strokeStyle = `rgba(226,196,255,${a})`; x.lineWidth = lw; x.beginPath(); x.arc(m, m, R * 1.005, 0, 7); x.stroke(); }
  return c;
}

/** Foreground crystals for the left side; the right side mirrors it. */
export function paintCurtain(w = 760, h = 1100) {
  const { c, x } = make(w, h), r = seeded(101);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 17; i++) { const v = i / 16, len = w * (0.42 + r() * 0.4) * (1 - layer * 0.17), lit = mix([92, 48, 168], [198, 150, 255], layer / 2.4); shard(x, -26 - r() * 30, v * h * 1.06 - 20, len, len * (0.09 + r() * 0.07), (v - 0.42) * -1.25 + (r() - 0.5) * 0.35, mix([10, 5, 20], [40, 18, 82], layer / 2), lit, layer * 0.35); }
  for (let i = 0; i < 13; i++) { const u = i / 13, len = h * (0.52 - u * 0.42) * (0.7 + r() * 0.5); shard(x, u * w * 0.86, h + 30, len, len * (0.09 + r() * 0.05), -Math.PI / 2 + 0.1 + u * 0.35 + (r() - 0.5) * 0.2, [13, 6, 28], mix([106, 58, 186], [218, 176, 255], r() * 0.7), 0.5); }
  return c;
}

/** Small pastel studies for the reel and arc cards. */
export function paintCard(i: number, w = 300, h = 380) {
  const { c, x } = make(w, h), r = seeded(200 + i), hue = [[214, 196, 255], [255, 208, 228], [196, 222, 255], [255, 226, 204], [204, 244, 232], [238, 204, 255], [255, 240, 196], [190, 206, 255], [255, 200, 208]][i % 9], g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(mix(hue, [255, 255, 255], 0.55))); g.addColorStop(1, rgba(mix(hue, [128, 84, 206], 0.34))); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const s = x.createRadialGradient(w * (0.3 + r() * 0.4), h * 0.36, 4, w * 0.5, h * 0.36, w * 0.55); s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = s; x.fillRect(0, 0, w, h);
  const k = 5 + (i % 4) * 2; for (let j = 0; j < k; j++) { const u = (j + 0.5) / k, len = h * (0.28 + 0.4 * Math.sin(u * 3.14 + i) ** 2) * (0.75 + r() * 0.4); shard(x, u * w + (r() - 0.5) * 26, h * 0.86 + r() * 60, len, len * (0.1 + r() * 0.06), -Math.PI / 2 + (u - 0.5) * (0.5 + (i % 3) * 0.4), mix(hue, [92, 52, 170], 0.62), mix(hue, [255, 255, 255], 0.35), 0.8); }
  return c;
}
