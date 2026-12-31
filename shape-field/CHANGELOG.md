# Shape Field changelog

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
- Skip shading hidden paper layers.

## [1.0.1] - 2026-12-26

- Standardise the standalone example and renderer formatting without changing the public configuration.

## [1.0.0]

- Layer moving paper shapes with soft shadows, fixed grain and travelling impressions.
- Set the number, size, depth and speed of impressions.
- Adjust sheet movement independently with Drift rate.
- Use 11 preset palettes or custom colours, follow the host theme and repeat a layout with an optional `seed`.
