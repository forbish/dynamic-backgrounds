# Viridian

**[Open Viridian in the gallery →](https://forbish.github.io/dynamic-backgrounds/#viridian)**

Fine green filaments curl through two opposing currents. A pool of light rises from the bottom edge. The WebGL shader draws the entire scene without images or textures.

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#viridian?speed=50&twist=115&lines=85) · Slow currents with deeper folds and softer highlights.

| Control    | Key        | Range   | Default | Effect                                      |
| ---------- | ---------- | ------- | ------- | ------------------------------------------- |
| Speed      | `speed`    | 0–300%  | 75      | Set the overall pace, or use zero to freeze |
| Drift rate | `drift`    | 0–500%  | 100     | Move the currents beneath the filaments     |
| Scale      | `scale`    | 40–300% | 100     | Zoom into the folds                         |
| Swirl      | `twist`    | 0–160%  | 100     | Tighten the eddies                          |
| Filaments  | `lines`    | 0–200%  | 100     | Adjust the fine highlights                  |
| Glow       | `glow`     | 0–200%  | 100     | Light the ink from below                    |
| Contrast   | `contrast` | 0–200%  | 100     | Fade into the background or deepen colour   |

Choose a palette or set `palette` to `"custom"` and provide `low` and `high` as six-digit hex colours. The host follows the page or system theme. Set `theme` to `"dark"` for black and lime or `"light"` for mint. Override the canvas colours with `backgroundDark` and `backgroundLight`.

## Embed

Copy `background.js` and the `viridian` folder beside your page and paste this inside `<body>`. **Export → Save HTML** bundles everything into a single offline page.

```html
<link rel="stylesheet" href="./viridian/viridian.css" />
<div class="viridian" aria-hidden="true" data-config='{"speed":50,"twist":115,"lines":85}'></div>
<script defer src="./background.js"></script>
<script defer src="./viridian/viridian.js"></script>
```

**Reload** generates a new arrangement. **Keep starting arrangement** saves the seed in the export. Try `"seed":15` with `"theme":"dark"` for a tall central plume. Reduced motion or `"paused":true` holds a still frame. Without WebGL, a CSS gradient follows the theme.
