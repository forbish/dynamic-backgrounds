<h1 align="center">
  <img src="assets/icon.svg" width="160" height="160" alt=""><br>
  Dynamic Backgrounds
</h1>

[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
![Language: CSS](https://img.shields.io/badge/language-CSS-663399?logo=css&logoColor=white)
![Language: JavaScript](https://img.shields.io/badge/language-JavaScript-F7DF1E?logo=javascript&logoColor=white)

A collection of parametric WebGL website backgrounds built with pure CSS and vanilla JavaScript. Each supports light and dark themes and reduced motion, with no runtime dependencies.

**[Open configurator](https://forbish.github.io/dynamic-backgrounds/)**

## Put one on your site

1. Open a preview, then adjust the colours, shapes and motion.
2. Choose **Export → Copy code** and paste it inside `<body>`. Keep the page background transparent.

**Use jsDelivr** pins the CSS and JavaScript to the matching release commit. For self-hosting, untick it and copy `background.js`, the background folder and any linked `blur.css` beside your page. **Save HTML** embeds the gallery’s own files for offline use.

<details>
<summary>Controls, sharing and themes</summary>

- Diamonds show live values. A dot marks a changed setting. Double-click a slider to reset it.
- **Reload** generates a new arrangement with the same settings.
- **Export → Copy link** shares your settings. Tick **Keep starting arrangement** to repeat the starting layout.
- Animations start at 60 fps, adapt from 24 to 240 fps and pause in hidden tabs. Exports do the same.
- Embeds follow your app’s theme, then the system. Set `data-theme="light"` or `"dark"` on `<html>` or `<body>` to choose a theme.
- Set the light and dark background colours separately from the palette.
- Enable **Background blur** to set the radius (0.25 to 24 px, initially 12 px) and include `blur.css` in exports. Remove `data-wallpaper-blur` from the wallpaper div to start sharp. For dialogs or errors, use `wallpaper.toggleAttribute("data-wallpaper-blur", dialog.open || hasError)`. The foreground stays sharp and clickable.

</details>

## Previews

### [Shape Canvas](https://forbish.github.io/dynamic-backgrounds/#shape-canvas)

[![Folds stretching across ivory and charcoal cloth](assets/shape-canvas.jpg)](https://forbish.github.io/dynamic-backgrounds/#shape-canvas)

### [Shape Field](https://forbish.github.io/dynamic-backgrounds/#shape-field)

[![Overlapping arcs and cut paper in light and dark](assets/shape-field.jpg)](https://forbish.github.io/dynamic-backgrounds/#shape-field)

### [Shape Bokeh](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh)

[![Soft discs of blue and amber in both themes](assets/shape-bokeh.jpg)](https://forbish.github.io/dynamic-backgrounds/#shape-bokeh)

### [Kaleidoscope](https://forbish.github.io/dynamic-backgrounds/#kaleidoscope)

[![A radial pattern in pastel and luminous colours](assets/kaleidoscope.jpg)](https://forbish.github.io/dynamic-backgrounds/#kaleidoscope)

### [Canyon Flow](https://forbish.github.io/dynamic-backgrounds/#canyon-flow)

[![Flowing contours in light and dark](assets/canyon-flow.jpg)](https://forbish.github.io/dynamic-backgrounds/#canyon-flow)

### [Viridian](https://forbish.github.io/dynamic-backgrounds/#viridian)

[![Green filaments curling through mint and black ink](assets/viridian.jpg)](https://forbish.github.io/dynamic-backgrounds/#viridian)

### [Gradient Ribbons](https://forbish.github.io/dynamic-backgrounds/#gradient-ribbons)

[![Twisting ribbons in light and dark](assets/gradient-ribbons.jpg)](https://forbish.github.io/dynamic-backgrounds/#gradient-ribbons)

<details>
<summary>Changelogs</summary>

[Gallery](CHANGELOG.md) · [Shape Canvas](shape-canvas/CHANGELOG.md) · [Shape Field](shape-field/CHANGELOG.md) · [Shape Bokeh](shape-bokeh/CHANGELOG.md) · [Kaleidoscope](kaleidoscope/CHANGELOG.md) · [Canyon Flow](canyon-flow/CHANGELOG.md) · [Viridian](viridian/CHANGELOG.md) · [Gradient Ribbons](gradient-ribbons/CHANGELOG.md)

</details>

[Development](DEVELOPERS.md) · [Releases](RELEASING.md) · [Security](SECURITY.md)
