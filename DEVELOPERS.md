# Development

## Run locally

Serve the checkout directly. Local exports use relative paths. Only the published gallery offers jsDelivr pins.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

[Open the gallery](http://127.0.0.1:8000/)

## Check your changes

Use the source checkout with Python 3.10+, Node 24.4+ and Chrome.

Run `trunk check --all` from the same operating system as your editor. Trunk links its cache into the checkout. Use a separate checkout for WSL if you run VS Code on Windows. The Node linters use native npm and need no global installs.

```sh
npm ci --ignore-scripts
npm test
python -B -m unittest discover -s tests
python -B scripts/package.py check
```

Browser tests stage the gallery in a temporary folder and simulate CDN pins locally. Published builds check the stable release catalog, Git tags and live jsDelivr responses. Local tests never need a published repository.

## Gallery glass

Renovate reads GlassKitPreset’s `cdn.json` and updates the URL and SHA-384 together in `scripts/package.py`. Pages uses the same URL for the stylesheet and CSP. Renovate checks weekly on Monday UTC. Stable minor and patch PRs can merge after required checks pass. Review majors and digest-only changes manually. If the CSS bytes change, refresh the offline bundle in that PR before merging. The package test checks parity.

Keep v1.0.1 until the v2 release and its shared verifier are reviewed. For v2 and later, use the standalone stylesheet. The protected-base check matches the offline bytes against the immutable release asset’s size and SHA-256, the exact jsDelivr response and the Pages SRI. It never downloads a package. Keep the release and CSS digest in the offline header and retain both licences.

For historical v1.0.1, the header of `preview.css` pins the GlassKitPreset release archive and stylesheet hashes. Verify the archive SHA-256 before extracting `package/dist/glasskit-preset.css`. Check the CSS digest, then replace only the contents of the `glasskit-preset` layer with those exact bytes, including both licenses. Keep local controls below the gallery marker. The preset bundles GlassKit and stays out of wallpaper exports.

## Shared background settings

Load `background.js` before the renderer. Both use classic scripts so downloaded pages work from disk. Call `DynamicBackgrounds.create(host, refresh)` once per wallpaper. Pass optional light and dark hex defaults after `refresh`.

- Spread `scene.fields` into the ranges. The gallery groups the background swatches automatically.
- Call `scene.paint(gl, location, settings)` when colours or theme change. The shader receives RGB plus a flag for a non-default colour. Keep the original palette shading when that flag is zero.
- Call `scene.mount()` after applying initial settings. Use `scene.animation` for scheduling and `scene.unitRandom` for seeded choices.
- The gallery applies `blur.css` to the iframe. An embed applies it to the wallpaper host. Toggle `data-wallpaper-blur` and set `--wallpaper-blur` to a CSS length. Keep blur out of the shader and the foreground.

## Animation budget

Keep `startAnimation` in sync across the standalone scripts. Exports run the same loop without the gallery.

- Start at 60 fps. Measure what the browser delivers in the existing animation loop. A display can support a higher rate than the browser offers.
- Step up after two consecutive one-second windows at 115 callbacks/s for 120 fps or 220 for 240. Below 200 callbacks/s leave 240. Below 115 return to 60. After a drop, require eight qualifying windows to step up.
- Return to 60 early if at least three consecutive gaps over 11 ms span 100 ms or more. Shape Canvas interpolates between surface solves above 60 fps.
- Check pixel density once per second while animating. Recalculate canvas dimensions when it changes and remeasure cadence on resume or resize.
- Measure browser frame intervals **before** skipping draws. Over roughly two seconds, an average above 21 ms caps drawing at 30 fps, above 36 ms at 24 fps. Count at most 150 ms per stall.
- Above 48 ms, reduce each canvas dimension to 85%, then 70% of its usual limit. Never change the visitor’s settings.
- Restore one step after six healthy windows. Restore detail first (below 43 ms), then 30 fps (below 34.5 ms) and 60 fps (below 18.5 ms).
- Stop the loop for hidden tabs, reduced motion and paused or static scenes. Restart the clock on resume.
- Removing a standalone host ends its animation and disconnects page listeners. A synchronous move keeps it alive. For a later remount, initialise a fresh host and script.

The browser tests simulate callback timing. When changing shaders, compare GPU draw time and seeded frames on the same hardware at the same resolution and rate.

## Project tools in `scripts/`

- `previews.cjs` generates the README images in `assets/`. Run `npm run previews` for the whole collection or `npm run previews -- kaleidoscope` for one background.
- `package.py` validates files, builds release ZIPs and stages Pages.

## Workflow tools in `.github/scripts/`

- `releases.py` checks the selected tags and prepares packages for CI.
- `component-releases.py` and `release-changelog.py` select changed components and check their release notes.

The Contractor manifest in `.github/contractor.json5` pins the `repo-template` release planner and changelog reader. Review both scripts together. The gallery and every renderer share ownership of `background.js` and `blur.css`. The gallery also owns its HTML, script, stylesheet and favicon. Each wallpaper owns its own HTML, JS and optional CSS, even though the gallery bundles them too.

To inspect a local merge, run `python -I .github/scripts/component-releases.py BASE_SHA MERGE_SHA` with full commit IDs. See [release checks](RELEASING.md#how-ci-selects-releases) before changing ownership.

## Add a wallpaper

1. Give it a folder, matching host class, standalone `index.html`, script and optional stylesheet. Include the MIT notice in the script so it travels with HTML exports.
2. [Migrate release ownership](RELEASING.md#how-ci-selects-releases) with the matching paths in `scripts/package.py`, then add the gallery option. Use `data-script-only` if there’s no CSS.
3. Add the README, changelog, preview seed and tests. Check both themes, reduced motion and WebGL fallback.

<details>
<summary>How the controls work</summary>

Only handle preview messages from the parent frame with `?preview`. Reply to `wallpaper:inspect` with `wallpaper:controls`. Each range needs a label, min, max, step and default value. A pair creates two handles. Optional `shapes` and `curved` enable shape controls.

Handle `wallpaper:configure` for settings. Reload starts the iframe with a fresh unsigned 32-bit `seed`. Read it before generating the scene, using `data-config` for standalone embeds. Keep unsupported controls in the schema and list their keys in `hidden` so bookmarks survive fallback.

</details>
