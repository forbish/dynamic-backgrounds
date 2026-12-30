# Kaleidoscope changelog

## [Unreleased]

## [1.1.0] - 2026-12-30

- Adapt to fast displays up to 240 fps and tolerate brief frame delays.
- Rescale when the display density changes, even without a window resize.
- Stop drawing and release page listeners when an app removes the background.
- Preserve smooth, fine-grained motion when the wallpaper runs for hours.

## [1.0.2] - 2026-12-30

- Adapt between 60, 30 and 24 fps under load, restoring detail before frame rate.

## [1.0.1] - 2026-12-26

- Standardise the standalone example and renderer formatting without changing the public configuration.

## [1.0.0]

- Embed a folded WebGL pattern with one script and a host element.
- Set the number of folds and layers, then adjust intensity and blur.
- Fix speed, scale, hue and saturation or let each drift within chosen bounds.
- Use 11 preset palettes or custom colours, follow the host theme and repeat a layout with an optional `seed`.
