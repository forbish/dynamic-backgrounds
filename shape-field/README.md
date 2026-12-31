# Shape Field

**[Open Shape Field in the gallery →](https://forbish.github.io/dynamic-backgrounds/#shape-field)**

Layers of paper slide past each other while smaller impressions rise and settle.

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#shape-field?speed=40-90&depth=60-150&scale=65-140&count=3) · Set impressions to zero to watch just the sheets.

Use **Export → Keep starting arrangement** to include a `seed` (0–4294967295). Playback starts from the beginning.

| Control      | Key        | Limits                 | Default      | What it does                                       |
| ------------ | ---------- | ---------------------- | ------------ | -------------------------------------------------- |
| Palette      | `palette`  | 11 presets or `custom` | `"original"` | Choose a palette                                   |
| Cool tint    | `low`      | Hex colour             | `"#597bad"`  | First custom colour                                |
| Warm tint    | `high`     | Hex colour             | `"#ffac75"`  | Second custom colour                               |
| Contrast     | `contrast` | 0–200%                 | `100`        | Soften or deepen light and shade                   |
| Speed        | `speed`    | 10–300%                | `[100,100]`  | Set the pace                                       |
| Drift rate   | `drift`    | 0–500%                 | `100`        | Adjust sheet movement relative to impression speed |
| Sheet motion | `motion`   | 0–180%                 | `100`        | Move the large sheets                              |
| Depth        | `depth`    | 0–180%                 | `[100,100]`  | Raise or sink impressions                          |
| Scale        | `scale`    | 30–200%                | `[100,100]`  | Resize impressions                                 |
| Grain        | `grain`    | 0–200%                 | `100`        | Add paper texture                                  |
| Impressions  | `count`    | 0–10                   | `5`          | Set the total                                      |

Pairs are `[min,max]`. Use equal ends to hold a value steady. Enter numbers without units.

Each impression samples its own speed, depth and scale. The sheets use the midpoint of speed multiplied by Drift rate. **Reload** changes the cuts and arcs. Some GPUs cap the count below 10. The CSS fallback keeps speed and pause.

Choose **Palette → Custom** to pick two colours or enter six-digit hex values.

**Presets** include `original`, `paper`, `spectrum`, `estuary`, `canyon`, `twilight`, `alpine`, `aurora`, `magma`, `lagoon` and `rose`.

Set **Drift rate** to zero for single sliders. Raise it again to restore your bounds during the same edit. Exports save fixed values as equal pairs.

## Embed

Choose **Export → Copy code** for a pinned jsDelivr embed. To self-host, copy `background.js` and the `shape-field` folder beside your page and paste this inside `<body>`.

```html
<link rel="stylesheet" href="./shape-field/shape-field.css" />
<div
  class="shape-field"
  aria-hidden="true"
  data-config='{"speed":[40,90],"depth":[60,150],"scale":[65,140],"count":3}'
></div>
<script defer src="./background.js"></script>
<script defer src="./shape-field/shape-field.js"></script>
```

**Pause** freezes the scene (`"paused":true`). **Reload** changes the arrangement. **Reset** restores defaults.

Omit `data-config` for defaults. The theme follows the app or system unless you lock `theme` to `"light"` or `"dark"`.

Set `backgroundLight` and `backgroundDark` to six-digit hex colours. Enable **Background blur** to include `blur.css`. Toggle `data-wallpaper-blur` on the host to blur the wallpaper behind a dialog.
