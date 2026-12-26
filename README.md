# <img src="assets/icon.svg" width="48" height="48" align="middle" alt=""> Dynamic Backgrounds

[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
![Language: CSS](https://img.shields.io/badge/language-CSS-663399?logo=css&logoColor=white)
![Language: JavaScript](https://img.shields.io/badge/language-JavaScript-F7DF1E?logo=javascript&logoColor=white)

Five parametric WebGL website backgrounds, built with pure CSS and vanilla JavaScript. All five support light and dark themes and reduced motion, with no runtime dependencies.

**[Open the interactive gallery →](https://forbish.github.io/dynamic-backgrounds/)**

<table>
  <tr>
    <td width="50%" align="center">
      <a href="shape-canvas/README.md"><strong>Shape Canvas</strong></a><br>
      <a href="https://forbish.github.io/dynamic-backgrounds/#shape-canvas"><img src="assets/shape-canvas.jpg" width="420" alt="Folds stretching across ivory and charcoal cloth"></a>
    </td>
    <td width="50%" align="center">
      <a href="shape-field/README.md"><strong>Shape Field</strong></a><br>
      <a href="https://forbish.github.io/dynamic-backgrounds/#shape-field"><img src="assets/shape-field.jpg" width="420" alt="Overlapping arcs and cut paper in light and dark"></a>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="shape-bokeh/README.md"><strong>Shape Bokeh</strong></a><br>
      <a href="https://forbish.github.io/dynamic-backgrounds/#shape-bokeh"><img src="assets/shape-bokeh.jpg" width="420" alt="Soft discs of blue and amber in both themes"></a>
    </td>
    <td width="50%" align="center">
      <a href="kaleidoscope/README.md"><strong>Kaleidoscope</strong></a><br>
      <a href="https://forbish.github.io/dynamic-backgrounds/#kaleidoscope"><img src="assets/kaleidoscope.jpg" width="420" alt="A radial pattern in pastel and luminous colours"></a>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="canyon-flow/README.md"><strong>Canyon Flow</strong></a><br>
      <a href="https://forbish.github.io/dynamic-backgrounds/#canyon-flow"><img src="assets/canyon-flow.jpg" width="420" alt="Flowing contours in light and dark"></a>
    </td>
    <td width="50%"></td>
  </tr>
</table>

## Put one on your site

1. Open a preview, then adjust the colours, shapes and motion.
2. Choose **Export → Copy code** and paste it inside `<body>`. Keep the page background transparent.

**Use jsDelivr** pins the CSS and JavaScript to the matching release commit. For self-hosting, untick it and copy the background folder beside your page. **Save HTML** embeds the gallery’s own files for offline use.

<details>
<summary>Controls, sharing and themes</summary>

- Diamonds show live values. A dot marks a changed setting. Double-click a slider to reset it.
- **Reload** generates a new arrangement with the same settings.
- **Export → Copy link** shares your settings. Tick **Keep starting arrangement** to repeat the starting layout.
- Embeds follow your app’s theme, then the system. Set `data-theme="light"` or `"dark"` on `<html>` or `<body>` to choose a theme.

</details>

<details>
<summary>Changelogs</summary>

[Gallery](CHANGELOG.md) · [Shape Canvas](shape-canvas/CHANGELOG.md) · [Shape Field](shape-field/CHANGELOG.md) · [Shape Bokeh](shape-bokeh/CHANGELOG.md) · [Kaleidoscope](kaleidoscope/CHANGELOG.md) · [Canyon Flow](canyon-flow/CHANGELOG.md)

</details>

[Development](DEVELOPERS.md) · [Releases](RELEASING.md) · [Security](SECURITY.md)
