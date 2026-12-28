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

## Project tools in `scripts/`

- `previews.cjs` generates the README images in `assets/`. Run `npm run previews` for the whole collection or `npm run previews -- kaleidoscope` for one background.
- `package.py` validates files, builds release ZIPs and stages Pages.

## Workflow tools in `.github/scripts/`

- `releases.py` checks the selected tags and prepares packages for CI.
- `component-releases.py` and `release-changelog.py` select changed components and check their release notes.

The Contractor manifest in `.github/contractor.json5` pins the `repo-template` release planner and changelog reader. Review both scripts together. The gallery owns its three root runtime files and the favicon. Each wallpaper owns its own HTML, JS and optional CSS, even though the gallery bundles them too.

To inspect a local merge, run `python -I .github/scripts/component-releases.py BASE_SHA MERGE_SHA` with full commit IDs. See [release checks](RELEASING.md#how-ci-selects-releases) before changing ownership.

## Add a wallpaper

1. Give it a folder, matching host class, standalone `index.html`, script and optional stylesheet. Include the MIT notice in the script so it travels with HTML exports.
2. [Migrate release ownership](RELEASING.md#how-ci-selects-releases), then register the gallery option and the files in `scripts/package.py`. Use `data-script-only` if there’s no CSS.
3. Add the README, changelog, preview seed and tests. Check both themes, reduced motion and WebGL fallback.

<details>
<summary>How the controls work</summary>

Only handle preview messages from the parent frame with `?preview`. Reply to `wallpaper:inspect` with `wallpaper:controls`. Each range needs a label, min, max, step and default value. A pair creates two handles. Optional `shapes` and `curved` enable shape controls.

Handle `wallpaper:configure` for settings. Reload starts the iframe with a fresh unsigned 32-bit `seed`. Read it before generating the scene, using `data-config` for standalone embeds. Keep unsupported controls in the schema and list their keys in `hidden` so bookmarks survive fallback.

</details>
