# ProductPage3D

[中文](README.md) · [Offline demos](https://raw.githubusercontent.com/IdlePixelLab/product-page-3d/main/docs/product-page-3d-demos.zip) · [Skill ZIP](https://github.com/IdlePixelLab/product-page-3d/archive/refs/heads/main.zip) · [MIT](LICENSE)

**Turn any product into a cinematic 3D website.**

Use ProductPage3D as a Codex skill or a standalone Three.js toolkit. Build interactive product pages, direct product films, export GLB models and test real interactions in a browser.

![ORBE lens and PULSE rhythm machine rendered in a browser](docs/preview.jpg)

## Two hands-on examples

[Download and extract the demos](https://raw.githubusercontent.com/IdlePixelLab/product-page-3d/main/docs/product-page-3d-demos.zip) and open either HTML file in a browser. If you have the source alone, follow the setup below to build the demos. Both examples are fictional products with Chinese controls.

- **[ORBE 50](assets/examples/orbe/piece/main.js)** — Drag the lens to open or close its eleven blades. Choose 结构 to separate the assembly or 取景 to focus on a flower. The depth-of-field effect is illustrative.
- **[PULSE 08](assets/examples/pulse/piece/main.js)** — Program 24 physical pads, vary tempo and tone, and export a WAV loop. Tapping active controls can produce sound.

The examples share runtime modules. Each owns its visuals, controls, geometry, pacing, and output. A new project begins with a small unbranded hinge fixture for testing.

## Use it as a Codex Skill

From your project root, run the following command once.

```sh
git clone --depth 1 https://github.com/IdlePixelLab/product-page-3d.git .agents/skills/product-page-3d
```

You can also [download the Skill ZIP](https://github.com/IdlePixelLab/product-page-3d/archive/refs/heads/main.zip) and extract it. Rename `product-page-3d-main` to `product-page-3d`. Place the entire folder containing `SKILL.md` in your workspace as `.agents/skills/product-page-3d/`. The entry point should be `.agents/skills/product-page-3d/SKILL.md`. Back up local edits before replacing an existing version.

Upgrading from Show3D? Back up the old skill folder outside `.agents/skills/` before installing the new version. Existing standalone projects need no migration.

Open the project in Codex. If the skill is missing, check the directory depth and restart Codex. See the [Codex skill guide](https://developers.openai.com/codex/skills/). Try this request.

> Use `$product-page-3d` to make a product page for a folding reading lamp. Let visitors drag the arm and see where light falls on a book. Make the interaction work on desktop and touch screens. Deliver editable source and offline HTML.

## Use the toolkit directly

Use Python 3.10+, Node.js 22.12+ and pnpm. From a standalone clone, create a sibling directory. If you installed inside a workspace, choose a new project path outside .agents instead.

```sh
python3 scripts/new_project.py ../pulse-demo --example pulse
cd ../pulse-demo
pnpm install --frozen-lockfile
pnpm run dev
```

Open the localhost URL from the terminal. Refresh to rebuild. Use `--example orbe` for the lens, omit the example for the starter, or use `--core-only` for just the runtime and its license. Choose a fresh destination each time.

- **`piece/`** contains your HTML, CSS, JavaScript, assets and product logic. Replace the fixture entirely.
- **`verify/`** holds real browser actions and optional dimensional checks. Update the selectors and assertions for your product.
- **`engine/`** contains independent ES modules. The Three.js adapters use version 0.180.0. The timeline, pointer utilities and surface lifecycle can work with other renderers.
- **`tools/`** builds the site and standalone HTML, produces inspection sheets and validates the deliverables. Run `node tools/run.mjs help` to list commands.

## Verify and deliver

Run these in the generated project.

```sh
pnpm test
pnpm run build
pnpm run check
node tools/run.mjs pack --source
```

Browser tasks use local Google Chrome by default. A matching Playwright browser is also supported. Use `pnpm exec playwright-core install webkit` if needed, then `node tools/run.mjs check --browser chrome,webkit`. Viewport emulation cannot establish physical device performance.

To export GLB and render six reference views, expose an exportable Three.js object through the model callback and run `pnpm run model`. For film production, provide a deterministic frame function. Use `pnpm run stills` before `pnpm run movie`. For real browser input recording, provide an action sequence and use `pnpm run record`. Encoding requires FFmpeg with libx264 and FFprobe. Use `--frames-only` to skip encoding.

Find the site in `dist/<build-id>/web/` and a standalone `offline.html` next to it. Checks, model exports and packs live under `out/`. For a complete interface reference in Chinese, see [the project guide](assets/engine/WORKFLOW.md). For local tests, see [Contributing](CONTRIBUTING.md).

The original code, documentation and examples are released under the [MIT License](LICENSE). Dependencies retain their [own licenses](THIRD_PARTY.md). Check permissions for any additional product assets you supply.
