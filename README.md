# EkoTrstika

Website for a friend's business, built as my capstone project.

## Status
🚧 Work in progress — capstone project

## Stack
- [Next.js](https://nextjs.org/)
- TypeScript
- Tailwind CSS
- npm

## Getting Started
```bash
npm install
npm run dev
```
Then open [http://localhost:3000](http://localhost:3000).

## Chat tools

The chat route ([src/app/api/chat/route.ts](src/app/api/chat/route.ts)) gives the model one server-side tool. The definition is in [src/lib/chat/tools.ts](src/lib/chat/tools.ts); the pure scoring logic and the Zod schema are in [src/lib/chat/lead-score.ts](src/lib/chat/lead-score.ts).

### `scoreLead`

Scores how good a fit a visitor's order is, once they have said what it is for and how many they want. The model supplies only what the visitor said; every number comes from code.

**Input** (Zod schema `leadInputSchema`; the model's arguments are validated against it before `execute` runs):

| Field | Type | Required | Notes |
|---|---|---|---|
| `purpose` | `"personal" | "gift" | "business"` | yes | |
| `quantity` | integer, 1 to 10000 | yes | |
| `timeline` | `"this-week" | "this-month" | "later"` | no | missing scores 0 and shows "Not given" |
| `country` | 2-letter ISO code | no | missing scores 0 and shows "Not given" |

**Returns** `LeadScore`:

```ts
{
  score: number;                 // 0..100, the sum of the factor points
  tier: "hot" | "warm" | "cold"; // >= 70, >= 40, below
  factors: { key: "purpose" | "quantity" | "timeline" | "delivery";
             label: string; points: number; max: number; detail: string }[];
  nextStep: string;
}
```

**Fails** by throwing `LeadScoringError` when `country` is not a delivery country (list in `SUPPORTED_COUNTRIES`, a placeholder to confirm with the shop owner). Try it in the chat: "I want 5 mugs for a gift, delivered to the US". Only this error's message reaches the browser. Bad model arguments and unexpected exceptions are replaced by a generic message and logged without the input.

### How a tool call renders

```
input-streaming -> input-available -> output-available
                                   -> output-error
```

[src/app/chat/LeadScoreCard.tsx](src/app/chat/LeadScoreCard.tsx) renders the part. Each state answers a different question:

| State | Question | Treatment |
|---|---|---|
| `input-streaming` | What is it doing? | "Preparing a lead check", fields appear as they arrive, the rest shimmer |
| `input-available` | With what input? | the full input, a spinner and "Scoring this order" |
| `output-available` | What came back? | score ring (SVG), tier, four factor meters, next step |
| `output-error` | What went wrong? | danger border, plain message, the input that was checked, "Try again" |

The card's outer box is the same DOM node in every state and keeps a minimum height; only the inside is re-keyed, with a 200 ms fade (off under `prefers-reduced-motion`). Approval states are not used by this tool.

Known limits: a reloaded chat shows the assistant's text but not the cards, because stored and incoming messages are sanitised to text only (so a client can never forge a tool result). Groq may send a tool call's input in one piece, in which case `input-streaming` is too brief to see; the component tests drive every state by hand.

## 3D viewer

Route: [/viewer](src/app/viewer/page.tsx). Live: https://my-capstone-project-alpha-jet.vercel.app/viewer (production).

### What I built

A 3D product viewer and mini configurator, built with React Three Fiber. It opens on a woven reed vase (the kind of product EkoTrstika sells), staged with image-based lighting and a soft contact shadow, auto-centred and auto-scaled to fit.

- **Orbit:** drag to rotate, scroll or pinch to zoom (touch works), auto-rotate with an adjustable speed.
- **Beyond orbiting:** click a part of the model (or pick it in the panel) to restyle just that part: colour, metalness, roughness, wireframe. Four environment presets (Studio, Sunset, Forest, Night) change the light and the backdrop. "Reset materials" restores the file’s own values.
- **Drop your own model:** drag any `.glb` onto the stage, or use "Open .glb…" (the keyboard-friendly way). The panel lists whatever materials the file contains. Wrong extension, empty or over 25 MB is rejected with a message; a file that cannot be parsed falls back to the vase.
- **Responsible loading:** the 3D code is a separate lazy chunk. It is not requested at all when the visitor has `prefers-reduced-motion`, Data Saver, a 2G connection, 2 GB of memory or less, or no WebGL. They get a static SVG poster, and a "Start the 3D scene" button where it is safe to offer one. A lost WebGL context stops the scene with a message instead of a blank box.

Where things are: pure logic in [src/lib/viewer/](src/lib/viewer) (fit, capability decision, file validation, material patches, presets; unit-tested), the scene in [Scene.tsx](src/app/viewer/Scene.tsx), the page UI in [Viewer.tsx](src/app/viewer/Viewer.tsx), the default model generator in [scripts/make-model.mjs](scripts/make-model.mjs), browser tests in [e2e/viewer.spec.ts](e2e/viewer.spec.ts), screenshots in [evidence/viewer/](evidence/viewer).

### Perf note (FE-10 lens)

Measured on the production build with [scripts/measure-viewer.mjs](scripts/measure-viewer.mjs) (headless Chromium, software WebGL, so frame times are a floor, not a phone benchmark). Raw output: [evidence/viewer/perf.txt](evidence/viewer/perf.txt).

| | JS over the wire (gzip) |
|---|---|
| Any other page, and `/viewer` with reduced motion | 248.5 KB |
| `/viewer` with the 3D scene | 540.0 KB (+291.5 KB, three.js + R3F + drei, lazy) |

- **Model:** 133 KB raw, 53.8 KB gzipped, 7,120 triangles, 3 draw calls. Generated by script, so there is no texture and no Draco/meshopt needed for it. Dropped models that use Draco or meshopt still load (drei fetches the decoder from its CDN only for those files).
- **No third-party requests:** the environments are built from a few emissive panels (`Lightformer`) and baked once into a 256 px cube map, not downloaded as HDRIs.
- **Frame rate:** the pixel ratio is capped at 1.5. Rendering is on demand: with auto-rotate off the scene drew **0 frames in 3 s idle**, and it is paused entirely while off screen (IntersectionObserver). With auto-rotate on, about 176 draw calls per second (3 to 4 per frame) even on software GL, and the page stayed at 60 fps for everything else. The soft shadow is rendered once, not every frame.
- **Time to scene:** about 1.8 s with software GL on localhost.
- **Memory:** materials are cloned per view and disposed on swap; dropped-file geometries, object URLs and the loader cache are released when the model changes.

Known limits: one-finger drag on the stage rotates instead of scrolling the page (it is kept to under 65 vh so there is room to scroll around it). Only `.glb` is accepted, not `.gltf` with separate files. Only standard PBR materials are editable.

### With more time

- Swap parts (for example weave pattern or lid) instead of only restyling them, and a real EkoTrstika product model with a baked texture compressed to KTX2.
- Let the shop owner publish a configuration as a share link and plug the viewer into the product pages.
- Screenshot / "copy my configuration" button, AR quick-look on phones, and a keyboard orbit mode.
- Run the same measurements on a real mid-range phone with CPU throttling in CI.

## Shader hero

Route: [/](src/app/page.tsx) (the home page). Live: https://my-capstone-project-alpha-jet.vercel.app/ (production, after the PR is merged).

A fullscreen fragment shader behind the home headline: slow reed-green aurora smoke, straw-gold where the flow is strongest, dark reed stalks swaying along the bottom, a warm glow and a gentle lean toward the cursor, then vignette and film grain. Raw WebGL1, no new dependency.

- **Shader:** [src/lib/shader/hero-shader.ts](src/lib/shader/hero-shader.ts). Nine numbered sections, each commented in plain words: noise toolbox, coordinates, mouse lean, domain-warped flow field, aurora ribbon, palette, reeds, readability guard, vignette and grain.
- **Uniforms:** `u_time` (own clock, paused while hidden), `u_resolution`, `u_mouse` (eased in JS, 0.3 s half-life).
- **Mouse:** `p += d * 0.2 * exp(-dot(d, d) * 3.0)` bends the sampled point toward the cursor, strongest near it and fading with distance.
- **Contrast is part of the design:** section 8 measures the pixel's WCAG relative luminance and scales it down above 0.15, so white text is always at least 4.5:1 whatever the flow does. Measured worst pixel: L 0.159, 5.0:1 ([evidence](evidence/shader/README.md)).
- **Responsible shipping (one line):** the drawing buffer is `min(devicePixelRatio, 1.5) × 0.6` of the CSS size and at most 1 M pixels, the loop stops when the tab is hidden or the hero is off screen, and with `prefers-reduced-motion` (or no WebGL / a lost context) it draws one still frame, or shows the same palette as a CSS gradient, with no loop at all.
- **Pure logic and tests:** [src/lib/shader/quality.ts](src/lib/shader/quality.ts) (DPR cap, pixel budget, run decision, frame-rate-independent easing) with boundary tests; [ShaderHero.test.tsx](src/app/ShaderHero.test.tsx) covers the no-WebGL fallback.
- **Browser check:** [scripts/shader-check.mjs](scripts/shader-check.mjs) runs Chromium, desktop Safari (WebKit), and iPhone 14 emulation in Chromium and WebKit, and writes [evidence/shader/results.json](evidence/shader/results.json).

Known limits: the two Safari rows are Playwright's WebKit build, not a real Safari or a real iPhone; the frame rates in the evidence come from software WebGL (SwiftShader), so they are a floor.

## Conventions
Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat`, `fix`, `docs`, `chore`...). See [CLAUDE.md](CLAUDE.md) for details.

## License
Released under the MIT License. See [License.md](License.md).
