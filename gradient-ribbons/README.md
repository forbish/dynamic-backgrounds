# Gradient Ribbons

[Gallery after publication](https://forbish.github.io/dynamic-backgrounds/#gradient-ribbons)

[Try a preset](https://forbish.github.io/dynamic-backgrounds/#gradient-ribbons?palette=aurora&count=6&entry=-20&exit=30&thickness=65-125) with six ribbons in aurora colours. Until publication, use the same hash on the local gallery.

- **Speed, scale and thickness** drift between two limits. Set drift rate to zero for fixed values.
- **Waves, wave height and twist** set the shape. Entry and exit tilt bend the ends independently.
- **Edge radius, shadow and sheen** control the rounded highlight and depth. Choose a palette or set two custom colours.
- **Light background** and **Dark background** set the base under the soft glow. They follow the active theme independently of the ribbon palette.

Copy the `gradient-ribbons` folder beside your page. Omit `data-config` for defaults.

```html
<link rel="stylesheet" href="./gradient-ribbons/gradient-ribbons.css" />
<div
  class="gradient-ribbons"
  aria-hidden="true"
  data-config='{"palette":"aurora","count":6,"entry":-20,"exit":30,"thickness":[65,125]}'
></div>
<script defer src="./gradient-ribbons/gradient-ribbons.js"></script>
```
