# Shape Bokeh

**[Open Shape Bokeh in the gallery →](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh)**

Blue and amber lights drift in and out of focus over Shape Field’s ivory and charcoal palette.

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh?speed=15-45&scale=40-125&blur=45-95&count=18) · Lower softness for crisp edges, or raise it for a hazy wash.

Use **Export → Keep starting arrangement** to include a `seed` (0–4294967295). Playback starts from the beginning.

| Control         | Key          | Limits                         | Default      | What it does                                       |
| --------------- | ------------ | ------------------------------ | ------------ | -------------------------------------------------- |
| Aperture        | `aperture`   | 15 shapes                      | `"circle"`   | Shape each light                                   |
| Points          | `points`     | 3–12                           | `5`          | Set the number of star tips                        |
| Corner radius   | `radius`     | 0–100%                         | `15`         | Round polygons, crosses or star tips               |
| Starburst       | `starburst`  | 0–100%                         | `0`          | Add eight rays to each light                       |
| Starburst scale | `burstScale` | 0–200%                         | `[50,120]`   | Size the rays independently                        |
| Ray origin      | `origin`     | `[x,y]` within a radius of 100 | `[0,0]`      | Position rays relative to each light               |
| Palette         | `palette`    | 11 presets or `custom`         | `"original"` | Choose a palette                                   |
| Colour A        | `low`        | Hex colour                     | `"#597bad"`  | First custom colour                                |
| Colour B        | `high`       | Hex colour                     | `"#ffac75"`  | Second custom colour                               |
| Contrast        | `contrast`   | 0–200%                         | `100`        | Soften or deepen light and shade                   |
| Speed           | `speed`      | 5–300%                         | `[35,100]`   | Set the drift rate                                 |
| Drift rate      | `drift`      | 0–500%                         | `100`        | Adjust focus breathing relative to light movement  |
| Light scale     | `scale`      | 0–250%                         | `[30,140]`   | Resize the lights                                  |
| Softness        | `blur`       | 0–100%                         | `[10,85]`    | Soften the rims                                    |
| Lights          | `count`      | 1–48                           | `32`         | Set the total                                      |
| Glow            | `glow`       | 0–200%                         | `100`        | Brighten the light                                 |
| Grain           | `grain`      | 0–200%                         | `70`         | Add fine texture, with stronger contrast above 70% |

**Apertures** include `circle`, `oval`, `triangle`, `square`, `diamond`, `pentagon`, `hexagon`, `heptagon`, `octagon`, `nonagon`, `decagon`, `heart`, `star`, `flower` and `cross`.

[Try a six-blade aperture](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh?aperture=hexagon&palette=aurora&blur=0-15&starburst=30&burstScale=10-40). Short rays retain a thicker core as their length decreases.

Drag **Ray origin** or enter X and Y. Positive values move right and up. Arrow keys move one unit, Shift moves ten and Home centres the dot. Old corner bookmarks still work. Set Starburst above zero to see the rays.

Speed, scale and softness pairs are `[min,max]`. Use equal ends to hold a value steady. Enter numbers without units.

[Try seven-point stars](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh?aperture=star&points=7&radius=35&blur=0-12&glow=160) or [try hearts with a little sparkle](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh?aperture=heart&blur=0-18&starburst=25&glow=150). Lower softness to bring out the edges.

[Try rays alone](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh?scale=0&starburst=95&burstScale=30-180&blur=0). Set both Light scale handles to zero to hide the discs. Offsets follow the size of each light.

Each light drifts at its own pace and eases in and out of focus. Without WebGL the lights stay still.

**Original** gives you blue and amber lights. Choose **Paper** for muted tones. **Custom** starts from the current palette’s two endpoints and keeps your edited swatches as you try other presets.

Older links with `colour` still load their saved saturation.

**Presets** include `original`, `paper`, `spectrum`, `estuary`, `canyon`, `twilight`, `alpine`, `aurora`, `magma`, `lagoon` and `rose`.

Set **Drift rate** to zero for single sliders. Raise it again to restore your bounds during the same edit. Exports save fixed values as equal pairs.

## Embed

Choose **Export → Copy code** for a pinned jsDelivr embed. To self-host, copy `background.js` and the `shape-bokeh` folder beside your page and paste this inside `<body>`.

```html
<link rel="stylesheet" href="./shape-bokeh/shape-bokeh.css" />
<div
  class="shape-bokeh"
  aria-hidden="true"
  data-config='{"speed":[15,45],"scale":[40,125],"blur":[45,95],"count":18}'
></div>
<script defer src="./background.js"></script>
<script defer src="./shape-bokeh/shape-bokeh.js"></script>
```

**Pause** freezes the scene (`"paused":true`). **Reload** changes the arrangement. **Reset** restores defaults.

Omit `data-config` for defaults. The theme follows the app or system unless you lock `theme` to `"light"` or `"dark"`.

Set `backgroundLight` and `backgroundDark` to six-digit hex colours. Enable **Background blur** to include `blur.css`. Toggle `data-wallpaper-blur` on the host to blur the wallpaper behind a dialog.
