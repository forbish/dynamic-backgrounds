# Kaleidoscope

**[Open Kaleidoscope in the gallery →](https://forbish.github.io/dynamic-backgrounds/#kaleidoscope)**

A shifting pattern of mirrored colour, drawn with a single script.

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#kaleidoscope?speed=35-85&scale=130-190&hue=20-90&saturation=90-145) · Keep the folds fixed and let the hue wander between two colours.

Use **Export → Keep starting arrangement** to include a `seed` (0–4294967295). Playback starts from the beginning.

| Control    | Key          | Limits                 | Default      | What it does                                            |
| ---------- | ------------ | ---------------------- | ------------ | ------------------------------------------------------- |
| Palette    | `palette`    | 11 presets or `custom` | `"original"` | Choose a palette                                        |
| Colour A   | `low`        | Hex colour             | `"#597bad"`  | First custom colour                                     |
| Colour B   | `high`       | Hex colour             | `"#ffac75"`  | Second custom colour                                    |
| Contrast   | `contrast`   | 0–200%                 | `100`        | Soften or deepen light and shade                        |
| Speed      | `speed`      | 5–250%                 | `[100,100]`  | Set the pace                                            |
| Drift rate | `drift`      | 0–500%                 | `100`        | Set how quickly speed, scale, hue and saturation change |
| Scale      | `scale`      | 25–350%                | `[100,100]`  | Zoom the pattern                                        |
| Hue        | `hue`        | 0–360°                 | `[0,0]`      | Rotate the palette                                      |
| Saturation | `saturation` | 0–200%                 | `[100,100]`  | Strengthen colours                                      |
| Intensity  | `brightness` | 10–200%                | `100`        | Brighten the lines                                      |
| Blur       | `blur`       | 0–3px                  | `0`          | Soften the image in 0.25px steps                        |
| Folds      | `folds`      | 1–14                   | `8`          | Set mirror repeats                                      |
| Layers     | `layers`     | 1–20                   | `12`         | Stack more contours                                     |

Pairs are `[min,max]`. Use equal ends to hold a value steady. Enter numbers without units.

At 100% drift, Speed takes 8–16 seconds to reach its next target. Scale, hue and saturation take 25–60 seconds each. Targets alternate between the lower and upper parts of each range. Folds and layers stay fixed to avoid sudden jumps. The CSS fallback shows a static pattern with hue, folds and blur.

Choose **Palette → Custom** to pick two colours or enter six-digit hex values.

**Presets** include `original`, `paper`, `spectrum`, `estuary`, `canyon`, `twilight`, `alpine`, `aurora`, `magma`, `lagoon` and `rose`.

Set **Drift rate** to zero for single sliders. Raise it again to restore your bounds during the same edit. Exports save fixed values as equal pairs.

## Embed

Choose **Export → Copy code** for a pinned jsDelivr embed. To self-host, put the `kaleidoscope` folder beside your page and paste this inside `<body>`.

```html
<div
  class="kaleidoscope"
  aria-hidden="true"
  data-config='{"speed":[35,85],"scale":[130,190],"hue":[20,90],"saturation":[90,145]}'
></div>
<script defer src="./kaleidoscope/kaleidoscope.js"></script>
```

**Pause** freezes the scene (`"paused":true`). **Reload** changes the arrangement. **Reset** restores defaults.

Omit `data-config` for defaults. The theme follows the app or system unless you lock `theme` to `"light"` or `"dark"`.
