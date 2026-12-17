# Astral Codex · 3D Spellbook

A Three.js spellbook you can flip through mid-cast. Jump from Fireball to Lightning and watch **five double-sided leaves turn in 410 ms**. Change your mind halfway through and the pages reverse from their current bends.

![The spellbook turning through the Phoenix, Kirin, Stag, Leviathan and Sylph illustrations](docs/astral-codex.webp)

Extracted from Neko Engine into a standalone TypeScript library and browser demo. The binding, gilt fittings, ribbon, hanging charm and leaves are geometry. Canvas draws the vellum, familiars and spell diagrams at runtime. **No engine install, asset downloads, API keys or backend.**

## Run the demo

Use Node.js 22.12+ or 24 and a WebGL 2 browser. In the repository root:

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Try **5**, then press **1** before the pages settle. Drag the book to tilt it. The speaker toggles synthesized chimes and a rustle at each spine crossing.

| Control | Action |
| --- | --- |
| Click a spell, or press **1–9** | Jump to its bookmark. Initially **1–5** in reading order. |
| **Q / E**, arrow keys, wheel or on-screen arrows | Previous / next spell. |
| **J / L** | Move the current spell left / right when settled. Its key goes with it. |
| **G + digit** | Rebind the selected spell. Occupied shortcuts swap. |
| **?** or **Edit bookmarks** | Rearrange and rebind without a keyboard. |
| **Space** or **Cast** | Pulse the seal and emit a `spellcast` event. During a turn, queue one cast for the destination. |
| **First person** | Show the low left-corner carry pose. Hold middle mouse or toggle **Raise book** to read on the left. |

Order and keys are saved in browser storage when available. The demo displays the book and casting signal, not a game world. Your game supplies hands, targets, damage, cooldowns and projectile effects.

## Use it in a Three.js project

Build a local package from this checkout. No registry release is required:

```sh
# In the spellbook repo after npm ci
npm pack
# In the consuming project, point npm at the generated file
npm install three@0.185.1 /path/to/neko-legends-spellbook-1.0.0.tgz
# For TypeScript projects
npm install -D @types/three@0.185
```

The ESM package includes type declarations. Three.js is a peer dependency. Create the book in the browser, after the DOM is available:

```js
import * as THREE from 'three';
import { createSpellbook } from '@neko-legends/spellbook';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(800, 600);
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(33, 800 / 600, 0.1, 20);
camera.position.z = 4.3;
const model = createSpellbook();
model.group.rotation.x = -0.26;

renderer.domElement.onclick = () => model.book.go(model.book.page === 1 ? 5 : 1);
let last = performance.now();
renderer.setAnimationLoop(now => {
  model.update(Math.max(0, (now - last) / 1000)); // seconds, once per frame
  last = now;
  renderer.render(model.scene, camera);
});

// On teardown: renderer.setAnimationLoop(null); model.dispose(); renderer.dispose();
```

Choose one rendering path:

- **Preview** — render `model.scene` with your camera as above. It includes two lights.
- **World object** — `yourScene.add(model.group)` moves just the book into your scene. Provide lights. The book faces +Z, is about 2.2 units wide, and has its origin in the center of the spine.
- **First person** — keep the group in the supplied scene. After `model.update(dt)` and your world render, call `model.renderOverlay(renderer, width / height)`. This pass clears depth, preserves color and restores `autoClear`. Set `model.book.inspecting` to raise or lower it. Optional third and fourth arguments position the casting seal relative to screen center, in viewport heights (+Y up). `createCodexGrip()` returns a function of `(aspect, book.zoom)` giving the lower spine target `x, y`, blend `weight`, and reference palm UV `u, v` for a sprite rig. Adapt the UV to your own glove art.

### State and casting

```js
const { book } = model;
book.go(book.pageFor(5));  // 1-based destination; 0 means no such bookmark
// Once book.turning is false, in your cast input handler:
const spell = book.cast();
if (spell) console.log(spell.element, spell.skill, spell.hand, spell.power);
// lightning, lightning-bolt, right, 1.75
```

- `book.pages` holds spell IDs in physical order. `book.selected` changes **at the start** of a turn. `book.move(-1 | 1)` reorders; `book.key(id)` and `book.bind(digit)` manage shortcuts. Pass `{ storage: localStorage }` to `createSpellbook` to opt into persistence.
- `book.cast()` returns `null` while turning or stowed. A successful cast returns a snapshot and starts a visual pulse. The demo in [demo/main.ts](demo/main.ts) adds input buffering and dispatches the snapshot as `event.detail` on a bubbling `spellcast` event. Apply `power` once, at cast time, in your own game logic.
- `book.setEquipped(false)` stows the book and settles the current turn. `model.update(dt)` advances the state and returns the number of leaves that crossed the spine. For simulation without a canvas, instantiate `new AstralCodex()` directly, call `setEquipped(true)` and use `step(dt)` instead.
- `model.dispose()` detaches the group and releases book-owned geometries, materials, textures and instance buffers. It does not dispose your renderer or unrelated scene objects.

### Custom page art

Supply `createSpellbook({ pageTexture })` to replace the drawings. The callback receives `(element, left, page)` for each face. The chapter plate uses `(null, left, 0)`. Return a **fresh** `THREE.Texture` per face; the book disposes it when replaced. Use a 512:704 aspect ratio, sRGB for color art, and mirror the reverse side (`left`) with `texture.repeat.x = -1; texture.offset.x = 1`. The exported `codexMap` already does this for the built-in art.

```js
import { createSpellbook, codexMap } from '@neko-legends/spellbook';

const custom = createSpellbook({
  pageTexture(id, left, page) {
    const map = codexMap(id, left, page);
    if (id === 'fire') {
      const ctx = map.image.getContext('2d');
      if (!ctx) throw new Error('Missing 2D context');
      ctx.resetTransform();
      ctx.fillStyle = '#652736';
      ctx.font = '18px serif';
      ctx.textAlign = 'center';
      ctx.fillText('First Edition', 256, 657);
    }
    return map;
  }
});
```

The sample layout is intentionally five spells plus a non-selectable Moonrise spread. To change names, colors and verses, edit `INSCRIPTIONS` in [src/codex.ts](src/codex.ts). The drawings are in [src/codex-ink.ts](src/codex-ink.ts). Each leaf is a 32 × 10 grid: [bendLeaf](src/codex-view.ts) integrates a changing tangent along each row, keeping segment lengths fixed and letting the upper edge lead the lower. Each turn takes 218 ms; adjacent leaves start 48 ms apart.

## Build and test

```sh
npm test                 # state, retargeting, geometry, grip and framing
npm run build            # dist/ library + declarations, site/ static demo
npm run preview          # serve the production demo locally
# Optional: point CHROMIUM at an installed Chromium executable
CHROMIUM=/path/to/chromium npm run test:browser
```

The browser check starts its own local preview server after the build. It exercises real WebGL output, keyboard and pointer input, remapping, reloads, casting and responsive layouts. The static demo uses relative paths, so you can serve `site/` from a subdirectory.

## License

[MIT](LICENSE) © Neko Legends. Includes the original procedural illustrations and demo. The static build also includes [Three.js's MIT notice](public/THREE-LICENSE.txt).
