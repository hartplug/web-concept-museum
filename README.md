# Museum of Web Concepts

A walk-through 3D museum in the browser. It holds 11 landing-page concepts, and each one opens as a working preview.

**[Walk through it live](https://hartplug.github.io/web-concept-museum/)**

![The museum](docs/museum.jpg)

These are **design concepts, not client work**. The brands, names, prices, quotes and figures are made up.

| # | Concept | Idea |
| --- | --- | --- |
| 1 | Vela Lab | 22,000 particles that change shape |
| 2 | Praetor VPN | A helmet seen through a bending glass card |
| 3 | LUCID | Silver jewellery told by scrolling |
| 4 | Strata | A spotlight that uncovers data inside rock |
| 5 | Sable | A skeleton watch that shows your local time |
| 6 | Vessel | A beating heart in a museum case |
| 7 | Securify | Wallet security in three chapters |
| 8 | Apex | Glass that splits light |
| 9 | Astra | A fall through a crystal-forest portal |
| 10 | Grass | 60,000 blades of grass in the wind |
| 11 | Flow | Paint with a live fluid simulation |

![Astra](docs/astra.jpg)

## Run it

You need [Node](https://nodejs.org) 20.19 or newer. There are no accounts or keys.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints, usually http://127.0.0.1:5173. `npm run build` makes a `dist` folder for any static web host.

## Controls

| Where | Do this |
| --- | --- |
| Museum | Drag, swipe, scroll or press the arrow keys to walk. Press Enter to go in. |
| Shortcuts | `W` step back or closer, `S` shortlist, `L` list view, Home and End |
| Preview | Escape returns you to the museum. The top bar has tablet and phone sizes, and notes. |
| Motion | "Motion on" turns animation off everywhere. Your system's reduced-motion setting is followed. |

Add `?webgl=off` to the address to see the version for devices without 3D: a list, with still pictures in place of the scenes.

## How it is made

React, TypeScript, Vite, Three.js and Lenis. The 3D objects and scenes are made in code. Each preview runs in its own frame, so the designs never affect each other.

```
src/hall/        the 3D museum
src/ui/          museum controls, list view, preview bar
src/concepts/    one folder per concept, plus registry.ts with all names and notes
src/lib/         shared 3D and scrolling tools
scripts/         retakes the pictures on the museum walls
```

## Credits

- Put together by [Taiwo Philip](https://taiwophilip.com) with AI help: Claude wrote the code. The concept ideas came from a library of website design prompts.
- Flow follows Jos Stam's "Stable Fluids" (1999) and is inspired by Pavel Dobryakov's [WebGL-Fluid-Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) (MIT).
- Fonts come from [Fontsource](https://fontsource.org) under the SIL Open Font License. Icons are from [Lucide](https://lucide.dev) (ISC). All licences are in [third-party-licences.txt](public/third-party-licences.txt).

No open-source licence has been added, so please ask before reusing the designs or code.
