# Shape Bokeh changelog

## [Unreleased]

## [1.0.2] - 2026-12-30

- Adapt between 60, 30 and 24 fps under load, restoring detail before frame rate.
- Render soft circular lights more cheaply while keeping grain, sharp apertures and starbursts at full detail.

## [1.0.1] - 2026-12-26

- Standardise the standalone example and renderer formatting without changing the public configuration.

## [1.0.0]

- Choose from 15 aperture shapes, with adjustable corners and star points.
- Control focus, glow and grain. Start with blue and amber lights or choose Paper for muted tones.
- Add eight-ray starbursts and adjust their size and origin independently of light size.
- Use 11 preset palettes or custom colours, follow the host theme and repeat a layout with an optional `seed`.
