# Shape Canvas

**[Open Shape Canvas in the gallery →](https://forbish.github.io/dynamic-backgrounds/#shape-canvas)**

One sheet of cloth stretches over moving shapes.

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#shape-canvas?tension=1-10&depth=80-240&curved=1) · Pause and switch **Use arcs and bends** to compare the same folds.

Use **Export → Keep starting arrangement** to include a `seed` (0–4294967295). Playback starts from the beginning.

| Control       | Key        | Limits                 | Default      | What it does                                       |
| ------------- | ---------- | ---------------------- | ------------ | -------------------------------------------------- |
| Tension       | `tension`  | 1–300%                 | `[1,40]`     | Stretch across gaps                                |
| Depth         | `depth`    | 0–400%                 | `[0,400]`    | Raise the folds                                    |
| Feather       | `feather`  | 0–100%                 | `[20,65]`    | Soften the edges                                   |
| Scale         | `scale`    | 15–350%                | `[15,350]`   | Resize each impression                             |
| Palette       | `palette`  | 11 presets or `custom` | `"original"` | Choose a palette                                   |
| Cool tint     | `low`      | Hex colour             | `"#597bad"`  | First custom colour                                |
| Warm tint     | `high`     | Hex colour             | `"#ffac75"`  | Second custom colour                               |
| Contrast      | `contrast` | 0–200%                 | `100`        | Soften or deepen light and shade                   |
| Speed         | `speed`    | 10–300%                | `[10,300]`   | Change the drift rate                              |
| Drift rate    | `drift`    | 0–500%                 | `100`        | Adjust how quickly tension and colour washes drift |
| Wash strength | `colour`   | 0–180%                 | `[65,105]`   | Tint the cloth                                     |
| Overlap       | `overlap`  | 0–100%                 | `50`         | Blend crossing folds                               |
| Impressions   | `count`    | 1–30                   | `24`         | Set the total                                      |
| Wide folds    | `wide`     | 0–12                   | `6`          | Limit full-sheet folds                             |

Pairs are `[min,max]`. Use equal ends to hold a value steady. Enter numbers without units.

**Shape types** — `shapes` accepts a list of `line`, `corner`, `vertex` and `trapezium`. Keep at least one. Vertices have three to five spokes.

**Quadrilateral** keeps the `trapezium` key for older embeds. It includes squares, rectangles, rhombuses, parallelograms and trapeziums. With `"curved":true`, **Rounded** gives you circles, ellipses and rounded rectangles.

Wide folds are lines or corners and count towards the total. Lower-capacity devices cap impressions at 24 and wide folds at 6. The CSS fallback omits tension and overlap.

Choose **Palette → Custom** to pick two colours or enter six-digit hex values.

**Presets** include `original`, `paper`, `spectrum`, `estuary`, `canyon`, `twilight`, `alpine`, `aurora`, `magma`, `lagoon` and `rose`.

Set **Drift rate** to zero for single sliders. Raise it again to restore your bounds during the same edit. Exports save fixed values as equal pairs.

## Embed

Choose **Export → Copy code** for a pinned jsDelivr embed. To self-host, copy `background.js` and the `shape-canvas` folder beside your page and paste this inside `<body>`.

```html
<link rel="stylesheet" href="./shape-canvas/shape-canvas.css" />
<div
  class="shape-canvas"
  aria-hidden="true"
  data-config='{"curved":true,"tension":[1,10],"depth":[80,240]}'
></div>
<script defer src="./background.js"></script>
<script defer src="./shape-canvas/shape-canvas.js"></script>
```

**Pause** freezes the scene (`"paused":true`). **Reload** changes the arrangement. **Reset** restores defaults.

Omit `data-config` for defaults. The theme follows the app or system unless you lock `theme` to `"light"` or `"dark"`.

Set `backgroundLight` and `backgroundDark` to six-digit hex colours. Enable **Background blur** to include `blur.css`. Toggle `data-wallpaper-blur` on the host to blur the wallpaper behind a dialog.
