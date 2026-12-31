# Shape Canvas changelog

## [Unreleased]

## [2.0.0] - 2026-12-31

- Load the shared `background.js` before the renderer. It handles adaptive animation, seeds, theme changes and cleanup.
- Use the shared background settings for light and dark colours and optional blur.

## [1.1.0] - 2026-12-30

- Adapt to fast displays up to 240 fps and tolerate brief frame delays.
- Rescale when the display density changes, even without a window resize.
- Stop drawing and release page listeners when an app removes the background.
- Interpolate between surface updates to keep the solver at 20 updates per second or fewer.

## [1.0.2] - 2026-12-30

- Adapt between 60, 30 and 24 fps under load, restoring detail before frame rate.
- Blend between fabric calculations while updating the light every frame.

## [1.0.1] - 2026-12-26

- Standardise the standalone example and renderer formatting without changing the public configuration.

## [1.0.0]

- Stretch a single sheet over lines, corners, three- to five-spoke vertices and quadrilaterals.
- Switch to curved shapes and tune tension, depth, overlap and the spread of each fold.
- Control how quickly tension and colour washes change independently of shape movement.
- Use 11 preset palettes or custom colours, follow the host theme and repeat a layout with an optional `seed`.
