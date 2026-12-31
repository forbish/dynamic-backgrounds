# Gradient Ribbons

## [Unreleased]

## [1.1.0] - 2026-12-30

- Adapt to fast displays up to 240 fps and tolerate brief frame delays.
- Rescale when the display density changes, even without a window resize.
- Stop drawing and release page listeners when an app removes the background.

## [1.0.0]

- Animate layered WebGL ribbons with mirrored endpoints, adjustable waves, tilt, thickness and rounded twists.
- Set independent light and dark backgrounds, choose a palette and save a repeatable starting arrangement.
- Skip shading outside each ribbon face and adapt between 60, 30 and 24 fps under load.
