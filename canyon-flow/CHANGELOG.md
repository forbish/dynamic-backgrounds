# Canyon Flow changelog

## [Unreleased]

## [2.0.0] - 2026-12-31

- Load the shared `background.js` before the renderer. It handles adaptive animation, seeds, theme changes and cleanup.
- Use the shared background settings for light and dark colours and optional blur.

## [1.1.0] - 2026-12-30

- Adapt to fast displays up to 240 fps and tolerate brief frame delays.
- Rescale when the display density changes, even without a window resize.
- Stop drawing and release page listeners when an app removes the background.

## [1.0.2] - 2026-12-30

- Adapt between 60, 30 and 24 fps under load, restoring detail before frame rate.
- Cache terrain noise on supported GPUs and calculate uncached samples directly.

## [1.0.1] - 2026-12-26

- Standardise the standalone example and renderer formatting without changing the public configuration.

## [1.0.0]

- Animate a terrain map with 3 to 32 elevation bands.
- Tune erosion, contour lines and relief. Adjust the speed of the currents separately from the terrain.
- Choose colours for the valleys and peaks or start with the Estuary palette.
- Use 11 preset palettes or custom colours, follow the host theme and repeat a layout with an optional `seed`.
