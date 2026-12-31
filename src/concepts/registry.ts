export interface Concept {
  id: string;
  n: number;
  name: string;
  kind: string;
  tagline: string;
  /** What this preview demonstrates. */
  note: string;
  tryThis: string[];
  scenes: string[];
  type: string;
  palette: string[];
  /** Colour of the light that washes this bay of the museum. */
  wash: string;
  /** Sculpture shown on the plinth in the 3D gallery. */
  object: 'particles' | 'orbit' | 'horns' | 'ring' | 'sphere' | 'saturn' | 'strata' | 'watch' | 'heart' | 'bust' | 'star' | 'eclipse' | 'glass' | 'crystal' | 'grass' | 'fluid' | 'solar';
  /** Anything that stands in for missing or replaced material. */
  substitutes: string[];
  sources?: { label: string; url: string }[];
}

export const concepts: Concept[] = [
  {
    id: 'vela-lab', n: 1, name: 'Vela Lab', kind: 'Generative design atelier',
    tagline: 'We make algorithmic elegance',
    note: '22,000 surface-sampled particles morph through five forms while a blur layer keeps only the area around the cursor sharp.',
    tryThis: ['Move the pointer through the form to swirl it', 'Pick a form with the dots or keys 1 to 5'],
    scenes: ['Sphere', 'Diamond', 'Helix', 'Torus knot', 'Wave'],
    type: 'Instrument Serif, Space Grotesk', palette: ['#0e0e0e', '#e8e4de', '#c4a482', '#7eb8e0'], wash: '#d9a566', object: 'particles',
    substitutes: [],
  },
  {
    id: 'praetor', n: 2, name: 'Praetor VPN', kind: 'Privacy and VPN',
    tagline: 'Obsidian guard, Roman discipline',
    note: 'A living background is mirrored, pixel-aligned, inside a refracting glass card. Below it an armoured war-bull emerges from smoke.',
    tryThis: ['Watch the glass card bend the scene behind it', 'Scroll to the war-bull', 'Hover the info cards'],
    scenes: ['Hero', 'War-bull'],
    type: 'Imbue, Manrope', palette: ['#000000', '#0c0a0b', '#ff5a4d', '#a8623f'], wash: '#e0392b', object: 'horns',
    substitutes: ['No video or artwork was supplied. The helmet and war-bull are sculpted in code and rendered live.', 'Hero copy was written for this preview.'],
  },
  {
    id: 'lucid', n: 3, name: 'LUCID', kind: 'Heart-cut silver jewellery',
    tagline: 'Clear intent',
    note: 'A scroll-scrubbed push into a macro shot, then a pinned sideways product rail that opens into a full-bleed panel from the centre line.',
    tryThis: ['Scroll slowly, then back, through the hero', 'Keep scrolling to drive the rail sideways', 'Push the floating rings in the footer'],
    scenes: ['Hero scrub', 'Marquee', 'Product rail', 'Reveal', 'Story', 'White water'],
    type: 'Playfair Display, Manrope', palette: ['#ffffff', '#0a0a0a', '#e8e8e8', '#e81e63'], wash: '#f4c6d4', object: 'ring',
    substitutes: ['The model and hand footage was not supplied. A real-time 3D ring follows the same camera move.', 'Rail shots, cut-outs and the milky water are rendered in code.'],
  },
  {
    id: 'strata', n: 4, name: 'Strata', kind: 'Data and insight platform',
    tagline: 'Every layer tells a story',
    note: 'Two matched versions of one geological section, dormant and decoded, with a soft spotlight that uncovers the live data under the cursor.',
    tryThis: ['Drag the spotlight across the rock', 'Scroll to the story section'],
    scenes: ['Hero', 'Story'],
    type: 'Inter, Playfair Display', palette: ['#0c0d0c', '#5b5042', '#c8e630', '#4fd6e8'], wash: '#b9d62c', object: 'strata',
    substitutes: ['Both scene plates are drawn by a shader so they align exactly.'],
  },
  {
    id: 'sable', n: 5, name: 'Sable', kind: 'Skeleton automatic watch',
    tagline: 'Time, uncovered',
    note: 'One upright steel watch with a running movement, a green sunburst dial and quiet typography around generous empty space.',
    tryThis: ['Move the pointer to shift the light', 'Hover the buttons to feel the pull'],
    scenes: ['Hero'],
    type: 'Instrument Serif, Archivo', palette: ['#0b0b0c', '#f3f1ec', '#c9a227', '#14523a'], wash: '#2f8a5f', object: 'watch',
    substitutes: ['The photographic plate was not supplied. The watch is modelled in code and shows your local time.'],
  },
  {
    id: 'vessel', n: 6, name: 'Vessel', kind: 'Museum specimen',
    tagline: 'Kept, never for sale',
    note: 'A preserved anatomical heart floats in a lit vitrine and beats in step with the interface.',
    tryThis: ['Watch the plaque dot keep time with the heart', 'Scroll until the closing wordmark rises'],
    scenes: ['Vitrine', 'Statement', 'Collection', 'Manifesto', 'Enquiry', 'Beyond price'],
    type: 'Anton, Geist Mono, Inter', palette: ['#060608', '#eef0f3', '#ff2540', '#3a0d14'], wash: '#ff2540', object: 'heart',
    substitutes: ['The specimen image was not supplied. The heart is sculpted in code; catalogue details are fictional.'],
  },
  {
    id: 'securify', n: 7, name: 'Securify', kind: 'Crypto wallet security',
    tagline: 'Protect your crypto',
    note: 'A pinned hero in three chapters, each with time to dwell, ending on a purple aurora and a glitching perspective-grid footer.',
    tryThis: ['Scroll through all three stages and back up', 'Watch the stage pill at the bottom'],
    scenes: ['Protect', 'Vault', 'Custody', 'Layers', 'Numbers', 'Footer'],
    type: 'Readex Pro, Instrument Serif', palette: ['#000000', '#ffffff', '#a78bfa', '#7c3aed'], wash: '#7c3aed', object: 'bust',
    substitutes: ['The chrome figure video was not supplied. The figure is sculpted in code with live electric veins.', 'All figures are sample copy written for the preview.'],
  },
  {
    id: 'apex', n: 8, name: 'Apex', kind: 'Liquid glass showcase',
    tagline: 'Light, refracted',
    note: 'A single glass solid with true chromatic dispersion turns behind frosted cards as the page scrolls.',
    tryThis: ['Move the pointer to tilt the glass', 'Scroll to rotate it behind the cards'],
    scenes: ['Hero', 'Manifesto', 'Pillars', 'Stats', 'Quote', 'Close'],
    type: 'Instrument Serif, Space Grotesk', palette: ['#060608', '#f3eee0', '#d8a8b8', '#8fc4d8'], wash: '#c79ad0', object: 'glass',
    substitutes: ['The “city” HDRI downloads from the network, so a local light-box environment replaces it.'],
  },
  {
    id: 'astra', n: 9, name: 'Astra', kind: 'Crystal-forest portal',
    tagline: 'Fall into Astra',
    note: 'Layered artwork zooms through a round portal while crystal curtains part, then nine cards settle into an arc.',
    tryThis: ['Scroll to fall through the portal', 'Move the pointer to shift the layers', 'Keep going until the card arc rises'],
    scenes: ['Portal', 'World', 'Card arc'],
    type: 'Viaoda Libre, Imprima', palette: ['#0a0608', '#5b2a9e', '#c9b2f5', '#f3d9e8'], wash: '#8b4fe0', object: 'crystal',
    substitutes: ['The matched artwork layers were not supplied. All four are painted in code.', 'Scene two, reel and arc card copy was written for this preview.'],
  },
  {
    id: 'grass', n: 10, name: 'Grass', kind: 'Generative landings',
    tagline: 'The web, alive',
    note: 'Sixty thousand blades of wind-driven grass with a camera that travels six keyframes, one for each editorial section.',
    tryThis: ['Brush the pointer across the field', 'Press Space for a gust of wind'],
    scenes: ['Hero', 'Manifesto', 'Pillars', 'Stats', 'Quote', 'Plant'],
    type: 'Instrument Serif, Space Grotesk', palette: ['#050507', '#f2ede3', '#c9a45a', '#1a2d10'], wash: '#c9a45a', object: 'grass',
    substitutes: ['Runs on WebGL2 instancing instead of WebGPU compute so it opens in every current browser. Depth of field is approximated with fog.'],
  },
  {
    id: 'flow', n: 11, name: 'Flow', kind: 'Generative studio (Tide)',
    tagline: 'Move through it',
    note: 'A real Navier–Stokes fluid solver runs on the GPU. Your pointer paints velocity and colour behind the editorial copy.',
    tryThis: ['Drag anywhere to paint', 'Leave it alone and it paints itself'],
    scenes: ['Hero', 'Manifesto', 'Pillars', 'Quote', 'Close'],
    type: 'Instrument Serif, Space Grotesk', palette: ['#050505', '#f3eee0', '#d6b884', '#2fb7c9'], wash: '#1fa6b8', object: 'fluid',
    substitutes: ['Technique: Jos Stam, “Stable Fluids” (1999). Inspired by Pavel Dobryakov’s MIT-licensed WebGL-Fluid-Simulation; written from scratch.'],
    sources: [{ label: 'WebGL-Fluid-Simulation', url: 'https://github.com/PavelDoGreat/WebGL-Fluid-Simulation' }],
  },
];

export const byId = (id: string) => concepts.find((c) => c.id === id);
