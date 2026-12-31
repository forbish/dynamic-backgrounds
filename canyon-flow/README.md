# Canyon Flow

**[Open Canyon Flow in the gallery →](https://forbish.github.io/dynamic-backgrounds/#canyon-flow)**

A moving elevation map. Ridges rise, islands split and valleys fill as the contours drift.

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#canyon-flow?palette=canyon&layers=18&erosion=120&speed=55) · Warm sandstone with slow, winding ravines.

Use **Export → Keep starting arrangement** to include a `seed` (0–4294967295). Playback starts from the beginning.

| Control       | Key        | Limits                 | Default     | What it does                                     |
| ------------- | ---------- | ---------------------- | ----------- | ------------------------------------------------ |
| Palette       | `palette`  | 11 presets or `custom` | `"estuary"` | Colour the elevation bands                       |
| Valleys       | `low`      | Hex colour             | `"#153269"` | Custom low elevations                            |
| Peaks         | `high`     | Hex colour             | `"#ffbd69"` | Custom high elevations                           |
| Contrast      | `contrast` | 0–200%                 | `100`       | Soften or deepen light and shade                 |
| Speed         | `speed`    | 0–300%                 | `75`        | Freeze or accelerate the flow                    |
| Drift rate    | `drift`    | 0–500%                 | `100`       | Adjust how quickly the currents bend the terrain |
| Scale         | `scale`    | 40–300%                | `100`       | Zoom into the terrain                            |
| Layers        | `layers`   | 3–32                   | `14`        | Set the number of height bands                   |
| Erosion       | `erosion`  | 0–200%                 | `85`        | Bend the ridges and add fine detail              |
| Contour lines | `lines`    | 0–200%                 | `80`        | Change outline contrast                          |
| Relief        | `relief`   | 0–200%                 | `70`        | Shade the edges of each layer                    |

[Custom](https://forbish.github.io/dynamic-backgrounds/#canyon-flow?palette=custom&low=%231d154a&high=%23ff8060) blends two colours. Pick a swatch or enter a six-digit hex code. Both themes adapt the colours for contrast.

**Reload** generates a new landscape. **Pause** holds a frame (`"paused":true`). **Reset** restores defaults. Reduced motion holds the terrain still. Without WebGL you get a static gradient.

Older links with `colour` still load their saved saturation.

**Presets** include `original`, `paper`, `spectrum`, `estuary`, `canyon`, `twilight`, `alpine`, `aurora`, `magma`, `lagoon` and `rose`.

## Embed

Choose **Export → Copy code** for a pinned jsDelivr embed. To self-host, copy `background.js` and the `canyon-flow` folder beside your page and paste this inside `<body>`.

```html
<link rel="stylesheet" href="./canyon-flow/canyon-flow.css" />
<div
  class="canyon-flow"
  aria-hidden="true"
  data-config='{"palette":"canyon","layers":18,"erosion":120,"speed":55}'
></div>
<script defer src="./background.js"></script>
<script defer src="./canyon-flow/canyon-flow.js"></script>
```

Omit `data-config` for defaults. The theme follows the app or system unless you set `theme` to `"light"` or `"dark"`.

Set `backgroundLight` and `backgroundDark` to six-digit hex colours. Enable **Background blur** to include `blur.css`. Toggle `data-wallpaper-blur` on the host to blur the wallpaper behind a dialog.
