# Gradient Ribbons

**[Open Gradient Ribbons in the gallery](https://forbish.github.io/dynamic-backgrounds/#gradient-ribbons)**

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#gradient-ribbons?palette=aurora&count=6&entry=-20&exit=30&thickness=65-125) with six ribbons in aurora colours. Each ribbon exits at the mirrored height. If it starts 20% down the left edge, it finishes 80% down the right.

**Reload** picks new starting heights. Choose **Keep starting arrangement** when exporting to include the `seed`.

| Control              | Key                                 | Limits             | Default              |
| -------------------- | ----------------------------------- | ------------------ | -------------------- |
| Speed                | `speed`                             | 0–200%             | `[100,100]`          |
| Drift rate           | `drift`                             | 0–250%             | `100`                |
| Scale                | `scale`                             | 70–135%            | `[100,100]`          |
| Thickness            | `thickness`                         | 25–150%            | `[100,100]`          |
| Ribbons              | `count`                             | 1–8                | `5`                  |
| Waves                | `waves`                             | 0–1.6              | `0.8`                |
| Wave height          | `amplitude`                         | 0–135%             | `100`                |
| Twist                | `twist`                             | 0–160%             | `100`                |
| Entry and exit tilt  | `entry`, `exit`                     | −65° to 65°        | `0` each             |
| Edge radius          | `bevel`                             | 0–18 px            | `3`                  |
| Shadow               | `shadow`                            | 0–175%             | `100`                |
| Sheen                | `sheen`                             | 0–150%             | `100`                |
| Palette              | `palette`                           | Preset or `custom` | `"original"`         |
| Custom colours       | `low`, `high`                       | Hex                | `#433780`, `#ffca85` |
| Light and dark bases | `backgroundLight`, `backgroundDark` | Hex                | `#ebebff`, `#110e2b` |
| Contrast             | `contrast`                          | 0–200%             | `100`                |

Speed, scale and thickness can drift between two values. Set drift rate to zero for fixed values. Tilt bends the ends without moving them.

The animation starts at 60 fps, can reach 120 or 240 on fast displays and steps down to 30 or 24 under load. Hidden tabs stop drawing. Reduced motion or `"paused":true` holds a still frame. Without WebGL you get a static gradient.

## Embed

Choose **Export → Copy code** for a pinned jsDelivr embed. To self-host, copy `background.js` and the `gradient-ribbons` folder beside your page and paste this inside `<body>`.

```html
<link rel="stylesheet" href="./gradient-ribbons/gradient-ribbons.css" />
<div
  class="gradient-ribbons"
  aria-hidden="true"
  data-config='{"palette":"aurora","count":6,"entry":-20,"exit":30,"thickness":[65,125]}'
></div>
<script defer src="./background.js"></script>
<script defer src="./gradient-ribbons/gradient-ribbons.js"></script>
```

Omit `data-config` for defaults. The theme follows the app or system unless you set `theme` to `"light"` or `"dark"`.

Enable **Background blur** to include `blur.css`. Toggle `data-wallpaper-blur` on the host to blur the wallpaper behind a dialog.
