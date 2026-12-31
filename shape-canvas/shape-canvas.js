/*!
MIT License

Copyright (c) 2026 Forbish

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
  const paper = document.querySelector(".shape-canvas");
  if (!paper) return;

  const query = new URLSearchParams(location.search);
  const inGallery = parent !== window && query.has("preview");
  let initialConfig;
  if (paper.dataset.config) {
    try {
      initialConfig = JSON.parse(paper.dataset.config);
    } catch (error) {
      console.warn("Invalid Shape Canvas configuration.", error);
    }
  }
  const startSeed = inGallery && query.has("seed") ? Number(query.get("seed")) : initialConfig?.seed;
  const seeded = Number.isInteger(startSeed) && startSeed >= 0 && startSeed <= 0xffffffff;
  let state = startSeed;
  // Mulberry32 keeps a repeatable stream local to this standalone renderer.
  function unitRandom() {
    if (!seeded) return Math.random();
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const random = (a, b) => a + unitRandom() * (b - a);
  const defaultCurved =
    paper.dataset.style === "contours" ||
    (paper.hasAttribute("data-standalone") && new URLSearchParams(location.search).get("curved") === "1");
  let curved = defaultCurved;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });

  // Each impression needs four fragment uniform vectors, plus three shared by the pass.
  const extended = gl && gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) >= 4 * 30 + 3;
  const palettes = {
    original: "Original",
    paper: "Paper",
    spectrum: "Spectrum",
    estuary: "Estuary",
    canyon: "Canyon",
    twilight: "Twilight",
    alpine: "Alpine",
    aurora: "Aurora",
    magma: "Magma",
    lagoon: "Lagoon",
    rose: "Rose",
    custom: "Custom",
  };
  // Five stops per palette, from low to high.
  const ramps = {
    paper: [0.1, 0.13, 0.18, 0.21, 0.2, 0.21, 0.54, 0.55, 0.58, 0.82, 0.84, 0.87, 0.96, 0.92, 0.89],
    spectrum: [0.38, 0.19, 0.94, 0.05, 0.65, 0.99, 0.1, 0.84, 0.56, 1, 0.78, 0.1, 0.98, 0.19, 0.38],
    estuary: [0.12, 0.33, 0.43, 0.27, 0.63, 0.65, 0.69, 0.82, 0.69, 0.96, 0.86, 0.65, 0.86, 0.46, 0.32],
    canyon: [0.28, 0.16, 0.28, 0.61, 0.25, 0.27, 0.86, 0.46, 0.29, 0.98, 0.72, 0.45, 1, 0.92, 0.71],
    twilight: [0.14, 0.15, 0.37, 0.27, 0.36, 0.64, 0.57, 0.53, 0.8, 0.89, 0.66, 0.8, 1, 0.86, 0.72],
    alpine: [0.04, 0.19, 0.23, 0.12, 0.39, 0.33, 0.47, 0.65, 0.4, 0.79, 0.82, 0.63, 0.96, 0.99, 1],
    aurora: [0.11, 0.04, 0.29, 0.32, 0.14, 0.62, 0.1, 0.46, 0.74, 0.05, 0.83, 0.68, 0.81, 1, 0.54],
    magma: [0.09, 0.04, 0.15, 0.38, 0.06, 0.25, 0.8, 0.09, 0.14, 1, 0.47, 0.04, 1, 0.94, 0.39],
    lagoon: [0.01, 0.12, 0.32, 0.02, 0.36, 0.62, 0.03, 0.69, 0.78, 0.45, 0.9, 0.8, 1, 0.94, 0.74],
    rose: [0.22, 0.09, 0.29, 0.5, 0.17, 0.42, 0.81, 0.36, 0.53, 0.99, 0.66, 0.64, 1, 0.91, 0.78],
  };
  const originalPreview = [209, 213, 221, 239, 234, 231, 244, 235, 227].map((n) => n / 255);
  const darkPreview = [23, 31, 43, 35, 39, 47, 53, 50, 53].map((n) => n / 255);
  const ranges = {
    palette: {
      label: "Palette",
      options: palettes,
      darkPreview,
      ramps: { original: originalPreview, ...ramps },
      value: "original",
    },
    low: { label: "Cool tint", type: "color", value: "#597bad", when: { palette: ["custom"] } },
    high: { label: "Warm tint", type: "color", value: "#ffac75", when: { palette: ["custom"] } },
    contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    tension: { label: "Tension", min: 1, max: 300, step: 1, value: [1, 40], unit: "%" },
    depth: { label: "Depth", min: 0, max: 400, step: 5, value: [0, 400], unit: "%" },
    feather: { label: "Feather", min: 0, max: 100, step: 1, value: [20, 65], unit: "%" },
    scale: { label: "Scale", min: 15, max: 350, step: 5, value: [15, 350], unit: "%" },
    speed: { label: "Speed", min: 10, max: 300, step: 5, value: [10, 300], unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    colour: { label: "Wash strength", min: 0, max: 180, step: 5, value: [65, 105], unit: "%" },
    overlap: { label: "Overlap", min: 0, max: 100, step: 1, value: 50, unit: "%" },
    count: { label: "Impressions", min: 1, max: extended ? 30 : 24, step: 1, value: 24 },
    wide: { label: "Wide folds", min: 0, max: extended ? 12 : 6, step: 1, value: 6 },
  };
  const sampleRange = ([low, high], t) => low + (high - low) * t;
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255);
  function paperTints() {
    const stops = ramps[settings.palette];
    return stops ? [stops.slice(0, 3), stops.slice(-3)] : [rgb(settings.low), rgb(settings.high)];
  }
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  let [coolTint, warmTint] = paperTints();
  const limit = ranges.count.max;
  const marks = [];
  const positions = new Float32Array(limit * 4);
  const profiles = new Float32Array(limit * 4);
  const faces = new Float32Array(limit * 4);
  const details = new Float32Array(limit * 4);
  const direction = () => (unitRandom() < 0.5 ? -1 : 1);
  let width, height, diagonal;

  // Larger tips mirror their lower half to fit the same three plane uniforms.
  function makeVertex() {
    const count = unitRandom() < 0.7 ? 3 : unitRandom() < 0.5 ? 4 : 5;
    const a = random(78, 154);
    const b = random(Math.max(78, 206 - a), Math.min(154, 282 - a));
    const lengths = [random(0.33, 0.59), random(0.64, 0.94), random(1.03, 1.33)];
    if (unitRandom() < 0.5) lengths.reverse();
    const width = random(0.55, 1.1),
      height = random(0.56, 1.15);
    const rays = Array.from({ length: count }, (_, i) => {
      const theta = count === 3 ? ([0, a, a + b][i] * Math.PI) / 180 : (i * 2 * Math.PI) / count;
      const x = (count === 3 ? lengths[i] : width) * Math.cos(theta);
      const y = (count === 3 ? lengths[i] : height) * Math.sin(theta);
      return { angle: Math.atan2(y, x), length: Math.hypot(x, y), x, y };
    });
    const planes = rays.slice(0, 3).flatMap((p, i) => {
      const q = rays[(i + 1) % count];
      const det = p.x * q.y - p.y * q.x;
      return [(q.y - p.y) / det, (p.x - q.x) / det];
    });
    if (count === 4) planes.splice(4, 2, planes[0], planes[1]);
    return { rays, planes };
  }

  const features = [
    { name: "line", parameter: () => random(0.25, 0.82) },
    { name: "arc", parameter: () => random(0.75, 2.4) },
    { name: "bend", parameter: () => random(0.5, 2.15) },
    { name: "corner", parameter: () => random(0.27, 1.85) },
    { name: "vertex", parameter: () => 0 },
    { name: "fork", parameter: () => direction() * random(0.85, 1.8) },
    { name: "cove", parameter: () => random(0.85, 2.3) },
    { name: "trapezium", parameter: () => random(0.19, 0.46) },
    { name: "circle", parameter: () => random(0.36, 0.65) },
  ];

  const shapes = ["line", "corner", "vertex", "trapezium"];
  const isFold = (name) => name === "line" || name === "corner";

  function outline(name) {
    const kind = features.findIndex((feature) => feature.name === name);
    return { kind, name, parameter: features[kind].parameter() };
  }

  function curvedOutline(name) {
    if (name === "line") return outline(unitRandom() < 0.5 ? "arc" : "bend");
    if (name === "trapezium") return outline("circle");
    return outline(name === "corner" ? "cove" : "fork");
  }
  let enabled = shapes;
  let paused = inGallery; // Wait for the gallery’s first configuration before advancing.

  // Prefer an underrepresented size, especially with just a few wide folds.
  function sampleSize(group) {
    let best,
      distance = -1;
    for (let i = 0; i < 5; i++) {
      const candidate = unitRandom();
      const gap = group.reduce((d, mark) => Math.min(d, Math.abs(candidate - mark.size)), 1);
      if (gap > distance) {
        best = candidate;
        distance = gap;
      }
    }
    return best;
  }

  function chooseFamily(pool, group) {
    // Prefer underrepresented families without forcing a repeating order.
    const counts = Object.fromEntries(pool.map((type) => [type, 0]));
    for (const mark of group) if (Object.hasOwn(counts, mark.name)) counts[mark.name]++;
    const least = Math.min(...Object.values(counts));
    const candidates = pool.filter((type) => counts[type] === least || unitRandom() < 0.25);
    return candidates[Math.floor(random(0, candidates.length))];
  }

  function makeFace(straight) {
    const kind = Math.floor(random(0, 5)); // square, rectangle, parallelogram, rhombus, trapezium
    const base = random(0.37, 0.67);
    const skew = kind < 2 ? 0 : random(0.11, 0.38) * direction();
    let height;
    if (kind === 0) height = base;
    else if (kind === 3) height = Math.sqrt(base * base - (skew * skew) / 4);
    else height = random(0.26, 0.61);
    if (kind !== 4) straight.parameter = base;
    const round = Math.floor(random(0, 3)); // circle, ellipse, rounded rectangle
    return {
      base,
      height,
      skew,
      tiltX: random(-0.13, 0.13),
      tiltY: random(-0.13, 0.13),
      aspect: round ? random(0.48, 0.88) : 1,
      radius: round === 2 ? random(0.18, 0.65) : 1,
    };
  }

  function createMark(wide, choices = enabled) {
    const folds = choices.filter(isFold);
    const wideCount = marks.reduce((n, m) => n + Number(m.wide), 0);
    wide = wide && folds.length > 0 && wideCount < settings.wide;
    const group = marks.filter((m) => m.wide === wide);
    const name = chooseFamily(wide ? folds : choices, group);
    const vertex = name === "vertex" ? makeVertex() : null;
    const straight = outline(name),
      curved = curvedOutline(name);
    const face = name === "trapezium" ? makeFace(straight) : null;
    const duration = wide ? random(39, 68) : random(22, 55);
    const heading = random(0, 2 * Math.PI);
    const travel = duration * random(2, 11);
    return {
      // Both outlines use the same pose, pressure, age and vertex geometry.
      // Switching the entire sheet is reversible, even on a paused frame.
      name,
      vertex,
      face,
      wide,
      straight,
      curved,
      age: 0,
      duration,
      peak: random(0.25, 0.73),
      x: wide ? random(0.2, 0.8) : unitRandom(),
      y: wide ? random(0.2, 0.8) : unitRandom(),
      dx: travel * Math.cos(heading),
      dy: travel * Math.sin(heading),
      bend: random(-1.1, 1.1),
      angle: random(0, 2 * Math.PI),
      turn: direction() * duration * random(0.009, 0.039) * (wide ? 0.5 : 1),
      // Draw stable samples once, so dragging either bound remaps the same
      // scene. Wide and local spans overlap at the default scale range.
      size: sampleSize(group),
      depth: unitRandom(),
      pace: unitRandom(),
      span: wide ? 0.82 : 425,
      zoom: direction() * random(0.32, 0.78),
      lift: vertex ? random(10.5, 15) : wide ? random(7, 12) : random(5.5, 13),
      breadth: wide ? random(155, 320) : random(75, 200),
      tightness: random(2, 12),
      feather: unitRandom(),
      rise: random(0.32, 0.9),
      release: random(0.32, 0.9),
    };
  }

  function fill(initial) {
    while (marks.length < settings.count && enabled.length) {
      const mark = createMark(true);
      if (initial) mark.age = marks.length ? random(0.12, 0.88) : mark.peak + random(-0.15, 0.15);
      marks.push(mark);
    }
  }

  function shuffle() {
    marks.length = 0;
    fill(true);
  }
  // The lamp travels between random points in the footprint of the sheet.
  // Its height is in the same distance units as the contact geometry.
  function lampTarget(angle) {
    const radius = random(0.31, 0.48);
    return {
      angle,
      strength: random(0.9, 1.08),
      x: 0.5 + radius * Math.cos(angle),
      y: 0.5 + radius * Math.sin(angle),
      z: random(245, 490),
    };
  }

  const smooth = (t) => t * t * (3 - 2 * t);
  let from = lampTarget(random(0, 2 * Math.PI));
  let to = lampTarget(from.angle + direction() * random(0.9, 2.6));
  let leg = random(29, 57);
  let progress = random(0.1, 0.9);
  const light = new Float32Array(3);
  let strength;

  // Independent, smoothly joined paths. Random numbers are only needed
  // when a target is reached, never for a redraw of a paused frame.
  const paths = [];
  function drift(target, min, max, value = new Float32Array(1)) {
    let a = target(),
      b = target();
    let duration = random(min, max);
    let time = random(0, duration);
    function move(dt) {
      time += dt;
      if (time >= duration) {
        time -= duration;
        a = b;
        b = target();
        duration = random(min, max);
      }
      const t = smooth(time / duration);
      for (let i = 0; i < value.length; i++) value[i] = a[i] + (b[i] - a[i]) * t;
    }
    move(0);
    paths.push(move);
    return value;
  }

  const tension = drift(() => [unitRandom()], 37, 79);
  const colour = drift(() => [unitRandom()], 32, 71);
  const patches = [
    [0.21, 0.27, 0.29, 0.35],
    [0.64, 0.83, 0.19, 0.26],
    [0.83, 0.53, 0.23, 0.44],
    [0.24, 0.85, 0.24, 0.22],
  ];
  const washData = new Float32Array(patches.length * 4);
  patches.forEach(([x, y, rx, ry], i) =>
    drift(
      () => [
        x + random(-0.15, 0.15),
        y + random(-0.15, 0.15),
        rx * random(0.75, 1.28),
        ry * random(0.75, 1.28),
      ],
      39,
      91,
      washData.subarray(i * 4, i * 4 + 4)
    )
  );

  function advance(dt) {
    initialMarkState = undefined;
    const elapsed = (dt * sampleRange(settings.speed, 0.5)) / 100;
    const driftStep = (elapsed * settings.drift) / 100;
    if (driftStep) for (const move of paths) move(driftStep);
    progress += elapsed / leg;
    if (progress >= 1) {
      from = to;
      to = lampTarget(from.angle + direction() * random(0.9, 2.6));
      leg = random(29, 57);
      progress = 0;
    }
    for (let i = marks.length - 1; i >= 0; i--) {
      const mark = marks[i];
      mark.age += (dt * sampleRange(settings.speed, mark.pace)) / (100 * mark.duration);
      if (mark.age >= 1) marks.splice(i, 1);
    }

    // Refill expired slots at zero pressure. Independent lifetimes stagger
    // the arrivals while keeping the requested number of wide folds.
    if (marks.length < settings.count) {
      fill(false);
      packGeometry();
    }
  }

  // Shape parameters stay fixed between settings edits and mark replacements.
  let facesChanged = false;
  function packGeometry() {
    facesChanged = true;
    profiles.fill(0, marks.length * 4);
    marks.forEach((m, i) => {
      const k = i * 4;
      const edge = curved ? m.curved : m.straight;
      profiles[k + 2] = edge.kind;
      profiles[k + 3] = edge.parameter;
      details[k + 2] = sampleRange(settings.feather, m.feather) / 100;
      if (m.face) {
        faces[k] = curved ? m.face.aspect : m.face.base;
        faces[k + 1] = curved ? m.face.radius : m.face.height;
        faces[k + 2] = m.face.skew;
        details[k] = m.face.tiltX;
        details[k + 1] = m.face.tiltY;
      } else if (m.vertex) {
        details[k + 3] = Number(m.vertex.rays.length > 3);
        const n = m.vertex.planes;
        faces[k] = n[0];
        faces[k + 1] = n[1];
        faces[k + 2] = n[2];
        faces[k + 3] = n[3];
        details[k] = n[4];
        details[k + 1] = n[5];
      } else {
        details[k + 1] = m.tightness;
      }
    });
  }

  function positionLight() {
    const u = smooth(progress);
    light[0] = width * (from.x + (to.x - from.x) * u);
    light[1] = height * (from.y + (to.y - from.y) * u);
    light[2] = from.z + (to.z - from.z) * u;
    strength = from.strength + (to.strength - from.strength) * u;
  }

  function positionMarks() {
    marks.forEach((m, i) => {
      const t = m.age - m.peak;
      const phase = t < 0 ? m.age / m.peak : (1 - m.age) / (1 - m.peak);
      const easing = t < 0 ? m.rise : m.release;
      const pressure = smooth(phase + easing * phase * (1 - phase));
      const across = t * t * m.bend;
      const angle = m.angle + m.turn * t;
      const zoom = Math.exp(m.zoom * t);
      const scale = (zoom * sampleRange(settings.scale, m.size)) / 100;
      const span = m.span * (m.wide ? diagonal : 1) * scale;
      const k = i * 4;
      positions[k] = m.x * width + m.dx * t - m.dy * across;
      positions[k + 1] = m.y * height + m.dy * t + m.dx * across;
      positions[k + 2] = Math.cos(angle);
      positions[k + 3] = Math.sin(angle);
      profiles[k] =
        (Math.min(15, m.lift * Math.sqrt(zoom)) * pressure * sampleRange(settings.depth, m.depth)) / 100;
      profiles[k + 1] = span;
      if (!m.face && !m.vertex) details[k] = m.breadth * scale;
    });
  }

  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * .5 + .5;
      gl_Position = vec4(position, 0., 1.);
    }
  `;

  // Pack two 16-bit heights per RGBA8 texel. Linear sampling also interpolates
  // the unpacked values, without requiring floating point render targets.
  const common = `
    precision highp float;
    precision highp sampler2D;
    varying vec2 uv;
    uniform vec2 extent;
    uniform vec2 sheet;
    const float maxLift = 60.;
    vec2 packHeight(float h) {
      float v = clamp(h / maxLift, 0., 1.) * 255.;
      return vec2(floor(v) / 255., fract(v));
    }
    float unpackHeight(vec2 pair) {
      return maxLift * dot(pair, vec2(1., 1. / 255.));
    }
  `;

  const contacts =
    common +
    `
    uniform float overlap;
    uniform vec4 placement[${limit}];
    uniform vec4 profile[${limit}];
    uniform vec4 sides[${limit}];
    uniform vec4 detail[${limit}];

    // Round the transition to the sheet, preserving the height of the
    // contact itself. The outer end has zero slope even at low tension.
    float foot(float h, float feather) {
      float band = .4 * feather;
      float tail = max(0., band - abs(h));
      return max(0., h) + tail * tail / max(4. * band, .0001);
    }

    float support(vec2 p, vec4 pose, vec4 shape, vec4 planes, vec4 data) {
      vec2 local = (p - pose.xy) / shape.y;
      vec2 q = local * mat2(pose.zw, vec2(-pose.w, pose.z));
      if (shape.z > 6.5) {
        float distance;
        if (shape.z > 7.5) {
          vec2 d = abs(vec2(q.x, q.y / planes.x)) - shape.w * (1. - planes.y);
          distance = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - shape.w * planes.y;
        } else {
          // Two parallel bases, with independently sloping legs.
          float t = .5 + .5 * q.y / planes.y;
          float side = abs(q.x - planes.z * (1. - t)) - mix(shape.w, planes.x, t);
          distance = max(abs(q.y) - planes.y, side);
        }
        float rim = .085 + .22 * data.z;
        float face = clamp(.89 + dot(q, data.xy), .75, 1.);
        return shape.x * face * (1. - smoothstep(-.04, rim, distance));
      }
      if (shape.z > 3.5 && shape.z < 5.5) {
        if (shape.z > 4.5) {
          // Rotate the faces together with distance from the tip.
          // The curved creases keep their common origin and unequal lengths.
          float radius = length(q);
          if (radius > 1.34 * (1. + .4 * data.z)) return 0.;
          float angle = shape.w * radius;
          vec2 cs = vec2(cos(angle), sin(angle));
          q = q * mat2(cs, vec2(-cs.y, cs.x));
        }
        // The lowest of the sloping faces defines this solid. No
        // circular taper: each crease runs to its own projected endpoint.
        if (data.w > .5) q.y = abs(q.y);
        float drop = max(max(dot(q, planes.xy), dot(q, planes.zw)), dot(q, data.xy));
        return shape.x * foot(1. - drop, data.z);
      }

      float taper = 1. - dot(q, q);
      if (taper <= 0.) return 0.;
      float d;
      if (shape.z < .5) d = q.x * (1. + q.y * shape.w);
      else if (shape.z < 1.5) d = length(q + vec2(shape.w, 0.)) - shape.w;
      else if (shape.z < 2.5) d = q.x + shape.w * q.y * q.y * q.y;
      else if (shape.z < 3.5) d = (q.x + shape.w * abs(q.y)) / length(vec2(1., shape.w));
      else {
        // A continuously rounded elbow whose arms turn at different rates.
        float turn = length(vec2(q.y, .19));
        float x = shape.w * (turn - .19) * (1. + .38 * q.y);
        d = (q.x + x) / length(vec2(1., shape.w * q.y / turn));
      }

      // Round the narrow contact so it slides smoothly across grid cells.
      float r = d * shape.y;
      float bevel = 4. + 9. * data.z;
      float gap = (sqrt(r * r + bevel * bevel) - bevel) * (d < 0. ? .58 : 1.25) / data.x;
      float h = 1. - log(1. + data.y * gap) / log(1. + data.y);
      return shape.x * taper * taper * foot(h, data.z);
    }

    void main() {
      vec2 p = (uv - .5) * extent + .5 * sheet;
      float highest = 0.;
      vec2 pressure = vec2(0.);
      for (int i = 0; i < ${limit}; ++i) {
        if (profile[i].y == 0.) break; // Unused slots have zero span.
        if (profile[i].x <= 0.) continue;
        float h = support(p, placement[i], profile[i], sides[i], detail[i]);
        highest = max(highest, h);
        // Accumulate 1 - product(1 - lift^p) for p = 4 and p = 2.
        // Both are order independent. Fourth powers let a low ridge
        // disappear into a taller fold sooner than squared lifts do.
        float lift = h / maxLift;
        float squared = lift * lift;
        pressure += vec2(squared * squared, squared) * (1. - pressure);
      }
      // One contact keeps its exact height. Even a crowded crossing stays
      // within the same height range as the original rigid supports.
      float soft = maxLift * sqrt(sqrt(pressure.x));
      float combined = maxLift * sqrt(pressure.y);
      float height = overlap < .5 ? mix(highest, soft, 2. * overlap)
                                  : mix(soft, combined, 2. * overlap - 1.);
      gl_FragColor = packHeight(height).xyxy;
    }
  `;

  const reduce =
    common +
    `
    uniform sampler2D source;
    uniform vec2 delta;
    void main() {
      float a = unpackHeight(texture2D(source, uv + delta).rg);
      float b = unpackHeight(texture2D(source, uv - delta).rg);
      float c = unpackHeight(texture2D(source, uv + vec2(delta.x, -delta.y)).rg);
      float d = unpackHeight(texture2D(source, uv - vec2(delta.x, -delta.y)).rg);
      // Overlapping averages keep moving ridges from snapping between cells.
      float h = .25 * (a + b + c + d);
      gl_FragColor = packHeight(h).xyxy;
    }
  `;

  const relax =
    common +
    `
    uniform sampler2D source;
    uniform sampler2D obstacles;
    uniform vec3 stepData; // neighbour offsets and sag for this pass
    void main() {
      // Discrete membrane under a uniform load. Each patch follows its
      // neighbours unless it touches a solid. RG stays fixed, BA can lift off.
      vec2 delta = stepData.xy;
      vec2 floorPair = texture2D(obstacles, uv).rg;
      vec2 crossDelta = vec2(delta.x, -delta.y);
      vec2 neighbours = texture2D(source, uv + delta).ba
                      + texture2D(source, uv - delta).ba
                      + texture2D(source, uv + crossDelta).ba
                      + texture2D(source, uv - crossDelta).ba;
      float freeHeight = unpackHeight(neighbours * .25) - stepData.z;
      float current = unpackHeight(texture2D(source, uv).ba);
      // Resist downward steps so a wide sample cannot erase a narrow bridge.
      float height = max(unpackHeight(floorPair), max(freeHeight, mix(current, freeHeight, .24)));
      gl_FragColor = vec4(floorPair, packHeight(height));
    }
  `;

  const lighting =
    common +
    `
    uniform sampler2D source;
    uniform vec3 lamp;
    uniform vec4 tintA, tintB;
    uniform float dark;
    uniform float colour;
    uniform float strength;
    uniform vec4 washes[4];
    uniform float pitch;

    // Soft reflected colour from Shape Field. Sample it on the finished
    // surface so the washes follow the folds without affecting tension.
    float wash(vec2 at, vec4 patchData) {
      vec2 d = (at - patchData.xy) / patchData.zw;
      return exp(-dot(d, d));
    }

    vec3 paperTone(vec2 p, vec3 normal, out vec3 base) {
      vec3 pearl = mix(vec3(239., 234., 231.), vec3(35., 39., 47.), dark);
      vec3 bone = mix(vec3(244., 235., 227.), vec3(53., 50., 53.), dark);
      vec3 mist = mix(vec3(209., 213., 221.), vec3(23., 31., 43.), dark);
      if (tintA.w > .5) {
        float night = dark;
        mist = mix(115. + 134. * tintA.rgb, 12. + 86. * tintA.rgb, night);
        bone = mix(115. + 134. * tintB.rgb, 12. + 86. * tintB.rgb, night);
        pearl = mix(mist, bone, .5);
      }
      base = pearl;
      if (colour == 0.) return pearl;
      vec2 at = p / sheet + .32 * normal.xy;
      vec2 drift = .19 * (lamp.xy / sheet - .5);
      if (sheet.y > sheet.x) {
        at = at.yx;
        drift = drift.yx;
      }
      float warm = wash(at - drift, washes[0]) + .63 * wash(at + drift.yx, washes[1]);
      float cool = wash(at + drift, washes[2]) + .65 * wash(at - drift.yx, washes[3]);
      return pearl + colour * (warm * (bone - pearl) + cool * (mist - pearl));
    }

    float grain(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z) - .5;
    }

    float surface(vec2 coord) {
      return unpackHeight(texture2D(source, coord).ba);
    }

    // Look up the finished cloth towards the light. A raised fold can
    // screen its neighbour, even where their contact areas never meet.
    float occlusion(vec2 st, float h, vec3 light) {
      float horizon = 0.;
      float distance = 10.;
      for (int i = 0; i < 7; ++i) {
        float rise = surface(st + light.xy * distance / extent) - h;
        horizon = max(horizon, rise / distance);
        distance *= 1.55;
      }
      return smoothstep(.55 * light.z, 1.5 * light.z, horizon);
    }

    vec3 shadeSurface(vec2 p, out vec3 base) {
      // A flat sheet still has moving washes and grain, but no height samples.
      if (pitch == 0.) return paperTone(p, vec3(0., 0., 1.), base);
      vec2 st = (p - .5 * sheet) / extent + .5;
      vec2 dx = vec2(pitch / extent.x, 0.);
      vec2 dy = vec2(0., pitch / extent.y);
      vec2 slope = vec2(surface(st + dx) - surface(st - dx),
                        surface(st + dy) - surface(st - dy)) / (2. * pitch);
      vec3 normal = normalize(vec3(-slope, 1.));
      float h = surface(st);
      vec3 light = normalize(lamp - vec3(p, h));
      float diffuse = dot(normal, light) - light.z;
      float shade = sign(diffuse) * log(1. + 12. * abs(diffuse));

      // Less ambient light reaches the valleys between nearby contacts.
      vec2 reach = 48. / extent;
      float valley = .25 * (surface(st + reach) + surface(st - reach)
                    + surface(st + vec2(reach.x, -reach.y))
                    + surface(st - vec2(reach.x, -reach.y))) - h;

      vec3 color = paperTone(p, normal, base);
      vec3 lit = mix(vec3(25., 25., 24.), vec3(31., 32., 35.), dark);
      vec3 unlit = mix(vec3(40., 38., 36.), vec3(30., 31., 33.), dark);
      color -= 2. * max(valley, 0.);
      color -= strength * occlusion(st, h, light) * mix(18., 10., dark);
      color += 1.1 * strength * shade * (shade > 0. ? lit : unlit);
      color -= 6. * log(1. + 8. * length(slope));
      return color;
    }

    void main() {
      vec2 p = vec2(uv.x, 1. - uv.y) * sheet;
      vec2 pixel = gl_FragCoord.xy;
      float fibre = grain(floor(vec2(.37 * pixel.x - .52 * pixel.y, .31 * pixel.x + .26 * pixel.y)));
      float noise = grain(pixel) + .64 * fibre;
      vec3 base;
      vec3 color = shadeSurface(p, base);
      // Roll off the extremes so deep contacts retain shading and grain.
      vec3 shadows = max(vec3(21.) - color, vec3(0.));
      vec3 highlights = max(color - vec3(244.), vec3(0.));
      color += shadows * shadows / (17. + shadows);
      color -= highlights * highlights / (9. + highlights);
      color += noise * mix(7., 4., dark);
      if (tintB.w != 1.) color = mix(base, color, tintB.w);
      gl_FragColor = vec4(color / 255., 1.);
    }
  `;

  function renderer() {
    if (gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < limit * 4 + 3) return drawCSS;

    function program(fragment) {
      const id = gl.createProgram();
      function attach(type, code) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        gl.attachShader(id, shader);
        gl.deleteShader(shader);
      }
      attach(gl.VERTEX_SHADER, vertex);
      attach(gl.FRAGMENT_SHADER, fragment);
      gl.bindAttribLocation(id, 0, "position");
      gl.linkProgram(id);
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
      const u = { id };
      const count = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const { name } = gl.getActiveUniform(id, i);
        u[name.replace("[0]", "")] = gl.getUniformLocation(id, name);
      }
      return u;
    }

    const contactPass = program(contacts);
    const shrink = program(reduce);
    const solve = program(relax);
    const shade = program(lighting);
    gl.disable(gl.DITHER); // Data in the low byte affects the surface normals.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Coarse levels span gaps. The fine grid recovers edges. Cap the
    // overscan grid for very thin windows and small WebGL devices.
    const gridLimit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096);
    let pitch;
    const levels = [4, 10, 24].map((steps) => ({
      steps,
      read: target(),
      write: target(),
    }));
    if (levels.some((level) => !level.read || !level.write)) return drawCSS;
    const fine = levels[0];
    // Interpolate decoded heights between solves. Packed bytes cannot be averaged independently.
    let lastSurface = target(),
      phase = 0,
      steps;
    const blend = program(
      common +
        `
      uniform sampler2D source, older;
      uniform float fraction;
      void main() {
        float a = unpackHeight(texture2D(older,uv).ba);
        float b = unpackHeight(texture2D(source,uv).ba);
        gl_FragColor = packHeight(mix(a,b,fraction)).xyxy;
      }
    `
    );

    function target() {
      const texture = gl.createTexture();
      const buffer = gl.createFramebuffer();
      if (!texture || !buffer) {
        gl.deleteTexture(texture);
        gl.deleteFramebuffer(buffer);
        return null;
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, buffer };
    }

    function allocate({ texture }, { w, h }) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }

    function resize() {
      const block = 2 ** (levels.length - 1);
      pitch = Math.max(1.8 / (1 - 0.15 * quality), (Math.max(width, height) + 240) / (gridLimit - block));
      const cells = (size) => block * Math.ceil((size + 240) / (pitch * block));
      const w = cells(width),
        h = cells(height);
      if (fine.w === w && fine.h === h) return false;
      levels.forEach((level, index) => {
        level.w = w >> index;
        level.h = h >> index;
        allocate(level.read, level);
        allocate(level.write, level);
      });
      // Without a history buffer, keep the lower solve rate and light the latest surface.
      if (lastSurface) {
        allocate(lastSurface, fine);
        gl.bindFramebuffer(gl.FRAMEBUFFER, lastSurface.buffer);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          gl.deleteTexture(lastSurface.texture);
          gl.deleteFramebuffer(lastSurface.buffer);
          lastSurface = null;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      return true;
    }

    function render(output, source) {
      if (source) gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, output);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function setDomain(pass) {
      gl.useProgram(pass.id);
      gl.uniform2f(pass.sheet, width, height);
      gl.uniform2f(pass.extent, fine.w * pitch, fine.h * pitch);
    }

    function solveSurface() {
      positionMarks();
      gl.viewport(0, 0, fine.w, fine.h);
      gl.useProgram(contactPass.id);
      gl.uniform4fv(contactPass.placement, positions);
      gl.uniform4fv(contactPass.profile, profiles);
      if (facesChanged) {
        gl.uniform4fv(contactPass.sides, faces);
        facesChanged = false;
      }
      gl.uniform4fv(contactPass.detail, details);
      render(fine.read.buffer);

      gl.useProgram(shrink.id);
      for (let i = 1; i < levels.length; i++) {
        const level = levels[i],
          prev = levels[i - 1];
        gl.viewport(0, 0, level.w, level.h);
        gl.uniform2f(shrink.delta, 0.8 / prev.w, 0.8 / prev.h);
        render(level.read.buffer, prev.read);
      }

      gl.useProgram(solve.id);
      const load = (0.000068 * 100) / sampleRange(settings.tension, tension[0]);
      let previous = levels[levels.length - 1].read;
      for (let i = levels.length - 1; i >= 0; i--) {
        const level = levels[i];
        gl.viewport(0, 0, level.w, level.h);
        // Only the first step onto a finer grid needs two textures.
        // After it, the source carries both the obstacles and the sheet.
        const refine = previous !== level.read;
        if (refine) {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, level.read.texture);
          gl.activeTexture(gl.TEXTURE0);
          gl.uniform1i(solve.obstacles, 1);
        }
        const cell = pitch * 2 ** i;
        for (let step = 0; step < level.steps; step++) {
          // Widen then narrow the search without snapping to a new grid.
          const radius = Math.min(step, level.steps - 1 - step) + 0.5;
          const sag = load * (radius ** 2 + 0.25) * cell ** 2;
          gl.uniform3f(solve.stepData, radius / level.w, radius / level.h, sag);
          render(level.write.buffer, previous);
          if (refine && step === 0) gl.uniform1i(solve.obstacles, 0);
          previous = level.write;
          level.write = level.read;
          level.read = previous;
        }
      }
    }

    let flat;
    function configureSurface() {
      const resized = resize();
      flat = !marks.length || settings.depth[1] === 0;
      setDomain(contactPass);
      gl.uniform1f(contactPass.overlap, settings.overlap / 100);
      setDomain(shade);
      gl.uniform1f(shade.pitch, flat ? 0 : pitch * 2);
      gl.uniform4f(shade.tintA, ...coolTint, Number(settings.palette !== "original"));
      gl.uniform4f(shade.tintB, ...warmTint, settings.contrast / 100);
      gl.uniform1f(shade.dark, Number(paper.dataset.theme === "dark"));
      return resized;
    }

    function surface(relight) {
      // A resize or settings change needs an immediate, unblended result.
      if (relight !== undefined) {
        const resized = configureSurface();
        phase = 0;
        if (!flat && (resized || !relight)) solveSurface();
        return fine.read;
      }
      if (flat) return fine.read;
      if (!phase) {
        // Keep each blend the same length even if the frame cap changes mid-solve.
        steps = fps >= 60 ? fps / 20 : 2;
        if (lastSurface) {
          const spare = lastSurface;
          lastSurface = fine.read;
          fine.read = spare;
        }
        solveSurface();
      }
      phase = (phase + 1) % steps;
      if (!phase || !lastSurface) return fine.read;

      gl.useProgram(blend.id);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lastSurface.texture);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(blend.older, 1);
      gl.uniform1f(blend.fraction, phase / steps);
      gl.viewport(0, 0, fine.w, fine.h);
      render(fine.write.buffer, fine.read);
      return fine.write;
    }

    return (relight) => {
      const display = surface(relight);
      gl.useProgram(shade.id);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(shade.colour, sampleRange(settings.colour, colour[0]) / 100);
      if (!flat) gl.uniform1f(shade.strength, strength);
      if (settings.colour[1] > 0) gl.uniform4fv(shade.washes, washData);
      gl.uniform3fv(shade.lamp, light);
      render(null, display);
    };
  }

  function drawCSS() {
    positionMarks();
    paper.style.setProperty("--wash", sampleRange(settings.colour, colour[0]) / 100);
    while (paper.childElementCount > marks.length) paper.lastElementChild.remove();
    marks.forEach((mark, i) => {
      if (!paper.children[i]) paper.append(document.createElement("div"));
      const el = paper.children[i];
      const k = i * 4;
      const angle = Math.atan2(positions[k + 3], positions[k + 2]);
      const lx = light[0] - positions[k],
        ly = light[1] - positions[k + 1];
      const azimuth = Math.atan2(ly, lx) - angle - (mark.name === "corner" ? Math.PI / 4 : 0);
      const offset = (strength * 20 * Math.hypot(lx, ly)) / Math.hypot(lx, ly, light[2]);
      // Limit the raster size of the masked CSS layers for long folds.
      const span = Math.min(600, mark.span * (mark.wide ? diagonal : 1));
      const scale = profiles[k + 1] / span;
      el.className = "imprint " + (curved ? mark.curved : mark.straight).name;
      el.style.width = (200 * span) / width + "%";
      el.style.left = (100 * positions[k]) / width + "%";
      el.style.top = (100 * positions[k + 1]) / height + "%";
      el.style.opacity = Math.min(0.95, profiles[k] / 11);
      el.style.transform = `translate(-50%, -50%) rotate(${angle}rad) scale(${scale})`;

      el.style.setProperty("--blur", 12 + 32 * details[k + 2] + "px");
      if (mark.face) {
        const face = mark.face;
        const a = 50 * mark.straight.parameter;
        const x = 50 + 50 * face.skew;
        const b = 50 * face.base;
        const y = 50 * face.height;
        const size = 100 * mark.curved.parameter;
        el.style.setProperty("--diameter", size + "%");
        el.style.setProperty("--minor", size * face.aspect + "%");
        el.style.setProperty("--round", 50 * face.radius + "%");
        el.style.setProperty(
          "--polygon",
          `polygon(${x - a}% ${50 - y}%, ${x + a}% ${50 - y}%, ${50 + b}% ${50 + y}%, ${50 - b}% ${50 + y}%)`
        );
      }
      if (mark.vertex) {
        while (el.childElementCount > mark.vertex.rays.length) el.lastElementChild.remove();
        mark.vertex.rays.forEach((ray, j) => {
          if (!el.children[j]) el.append(document.createElement("span"));
          const arm = el.children[j];
          const strength = (Math.sin(azimuth - ray.angle) * offset) / 20;
          arm.style.width = 50 * ray.length + "%";
          arm.style.transform = `rotate(${ray.angle}rad)`;
          arm.style.opacity = 0.2 + 0.8 * Math.abs(strength);
          arm.style.setProperty("--top", strength < 0 ? "var(--light)" : "var(--shade)");
          arm.style.setProperty("--bottom", strength < 0 ? "var(--shade)" : "var(--light)");
        });
      } else {
        if (el.childElementCount) el.replaceChildren();
        el.style.setProperty("--x", offset * Math.cos(azimuth) + "px");
        el.style.setProperty("--y", offset * Math.sin(azimuth) + "px");
      }
    });
  }

  let draw, frame;

  let fps = 60,
    quality = 0;
  function startAnimation(render) {
    let lastTick = performance.now(),
      lastDraw = lastTick,
      carry = 0,
      windowMs = 0,
      samples = 0,
      healthy = 0;

    // A resume or resize can move us to a different display.
    fps = Math.min(fps, 60);
    const density = devicePixelRatio;
    let since = lastTick,
      callbacks = 0,
      steady = 0,
      required = 2,
      misses = 0,
      slowSince = 0;

    function backOff(limit) {
      fps = limit;
      required = 8;
      steady = misses = 0;
    }

    function measureRefresh(now) {
      if (fps > 60 && now - lastTick > 11) {
        if (++misses === 1) slowSince = lastTick;
        if (misses >= 3 && now - slowSince >= 100) backOff(60);
      } else misses = 0;

      callbacks++;
      if (now - since < 1000) return;
      const rate = (1000 * callbacks) / (now - since);
      since = now;
      callbacks = 0;
      if (fps < 60 || quality || draw === drawCSS) return;

      // Require headroom to enter 240, tolerate some jitter once there.
      const limit = rate >= (fps === 240 ? 200 : 220) ? 240 : rate >= 115 ? 120 : 60;
      if (fps > limit) backOff(limit);
      else if (fps === limit) steady = 0;
      else if (++steady >= required) {
        fps *= 2;
        steady = 0;
      }
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (now <= lastTick) return;

      // Measure the browser before skipping draws so a capped renderer can recover.
      if (now - since >= 1000 && density !== devicePixelRatio) return refresh();
      measureRefresh(now);
      windowMs += Math.min(150, now - lastTick);
      lastTick = now;
      samples++;
      if (windowMs >= 2000) {
        const average = windowMs / samples;
        windowMs = samples = 0;
        if (average > 36) fps = 24;
        else if (average > 21 && fps >= 60) fps = 30;
        if (average > 48 && quality < 2) {
          quality++;
          return refresh();
        }
        // Restore detail first, then one rate at a time after six healthy windows.
        const recoverBelow = quality ? 43 : fps === 24 ? 34.5 : 18.5;
        healthy = fps < 60 && average < recoverBelow ? healthy + 1 : 0;
        if (healthy === 6) {
          healthy = 0;
          if (quality) {
            quality--;
            return refresh();
          }
          fps = fps === 24 ? 30 : 60;
        }
      }

      const interval = 1000 / fps;
      const ms = now - lastDraw;
      const budget = ms + carry;
      if (budget < interval - 0.25) return;
      carry = Math.min(interval - 0.5, budget - interval);
      lastDraw = now;
      render(Math.min(100, ms) / 1000);
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh({ relight = false } = {}) {
    cancelAnimationFrame(frame);
    const w = paper.clientWidth,
      h = paper.clientHeight;
    if (document.hidden || !w || !h) return;
    // Keep the typical impression proportional to the visible paper area.
    const units = 1250 / Math.sqrt(w * h);
    width = w * units;
    height = h * units;
    diagonal = Math.hypot(width, height);
    if (draw !== drawCSS) {
      const scale = (1 - 0.15 * quality) * Math.min(devicePixelRatio, 2, Math.sqrt(4_000_000 / (w * h)));
      const x = Math.max(1, Math.round(w * scale)),
        y = Math.max(1, Math.round(h * scale));
      if (canvas.width !== x || canvas.height !== y) {
        canvas.width = x;
        canvas.height = y;
      }
    }
    packGeometry();
    positionLight();
    draw(relight);
    const washMoves =
      draw === drawCSS
        ? settings.drift > 0 && settings.colour[0] !== settings.colour[1]
        : settings.colour[1] > 0;
    const moving = (draw === drawCSS || settings.contrast > 0) && (settings.depth[1] > 0 || washMoves);
    if (moving && !reduced.matches && !paused && enabled.length) {
      startAnimation((dt) => {
        advance(dt);
        positionLight();
        draw();
      });
    }
  }

  // Let the observer deliver the initial frame as well as later resizes.
  const resize = new ResizeObserver(refresh);
  function start() {
    cancelAnimationFrame(frame);
    resize.disconnect();
    draw = drawCSS;
    if (gl && !gl.isContextLost()) {
      try {
        draw = renderer();
      } catch (error) {
        console.warn("Shape Canvas is using CSS.", error);
      }
    }
    paper.replaceChildren();
    if (draw !== drawCSS) paper.append(canvas);
    resize.observe(paper);
    if (inspected) describeControls();
  }

  function reconcileMarks(previous, wideLimit) {
    // Match a fresh embed until playback starts. Later edits keep surviving marks.
    if (initialMarkState !== undefined) {
      state = initialMarkState;
      shuffle();
      return;
    }
    let wide = 0;
    for (let i = marks.length - 1; i >= 0; i--) {
      const mark = marks[i];
      if (!enabled.includes(mark.name) || (mark.wide && wide >= settings.wide)) {
        marks.splice(i, 1);
      } else if (mark.wide) {
        wide++;
      }
    }
    marks.splice(settings.count);

    // Show a newly enabled type immediately, even while the scene is paused.
    function introduce(mark) {
      if (marks.length >= settings.count) marks.pop();
      mark.age = mark.peak;
      marks.unshift(mark);
    }
    for (const name of enabled) {
      if (!previous.includes(name)) introduce(createMark(false, [name]));
    }
    if ((settings.wide > wideLimit || !previous.some(isFold)) && enabled.some(isFold)) {
      const missing = Math.min(settings.count, settings.wide) - marks.filter((m) => m.wide).length;
      for (let i = 0; i < missing; i++) introduce(createMark(true));
    }
    fill(true);
  }

  function updateNumericSetting(key, range, value) {
    const { min, max } = range;
    const clamp = (n) => Math.min(max, Math.max(min, Math.round(n)));
    if (Array.isArray(settings[key])) {
      if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite)) return false;
      const lo = clamp(Math.min(...value));
      const hi = clamp(Math.max(...value));
      if (lo === settings[key][0] && hi === settings[key][1]) return false;
      settings[key] = [lo, hi];
    } else {
      if (!Number.isFinite(value) || clamp(value) === settings[key]) return false;
      settings[key] = clamp(value);
    }
    return true;
  }

  // A host can adjust the current scene without owning the render loop.
  function configure(values, initial = false) {
    const previous = enabled;
    const { count, wide } = settings;
    let relight = true;
    for (const [key, range] of fields) {
      const value = values[key];
      if (range.type === "color") {
        if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) settings[key] = value;
        continue;
      }
      if (range.options) {
        if (typeof value === "string" && Object.hasOwn(range.options, value)) settings[key] = value;
        continue;
      }
      if (!updateNumericSetting(key, range, value)) continue;
      if (key !== "speed" && key !== "drift" && key !== "colour" && key !== "contrast") relight = false;
    }
    if (typeof values.paused === "boolean") paused = values.paused;
    if (typeof values.curved === "boolean" && values.curved !== curved) {
      curved = values.curved;
      relight = false;
    }
    if (["dark", "light"].includes(values.theme)) paper.dataset.theme = values.theme;

    if (Array.isArray(values.shapes)) {
      const selected = shapes.filter(
        (name) =>
          values.shapes.includes(name) || (name === "trapezium" && values.shapes.includes("quadrilateral"))
      );
      enabled = selected.length ? selected : shapes;
    }
    [coolTint, warmTint] = paperTints();
    if (initial) return;
    const shapesChanged =
      enabled.length !== previous.length || enabled.some((name) => !previous.includes(name));
    if (count !== settings.count || wide !== settings.wide || shapesChanged) {
      reconcileMarks(previous, wide);
      relight = false;
    }
    refresh({ relight });
  }

  // Keep the full schema so a CSS fallback never erases saved WebGL settings.
  let inspected = false;
  function describeControls() {
    const hidden = draw === drawCSS ? ["tension", "overlap", "palette", "low", "high", "contrast"] : [];
    parent.postMessage({ type: "wallpaper:controls", ranges, shapes, curved: defaultCurved, hidden }, "*");
  }

  if (inGallery) {
    window.addEventListener("message", (event) => {
      if (event.source !== parent) return;
      const message = event.data;
      if (message?.type === "wallpaper:sample") {
        const samples = {
          tension: sampleRange(settings.tension, tension[0]),
          colour: sampleRange(settings.colour, colour[0]),
          speed: marks.map((m) => sampleRange(settings.speed, m.pace)),
          depth: marks.map((m) => sampleRange(settings.depth, m.depth)),
          scale: marks.map((m) => sampleRange(settings.scale, m.size)),
          feather: marks.map((m) => sampleRange(settings.feather, m.feather)),
        };
        parent.postMessage({ type: "wallpaper:samples", samples }, "*");
        return;
      }
      if (message?.type === "wallpaper:inspect") {
        inspected = true;
        describeControls();
      } else if (message?.type === "wallpaper:configure" && message.values) {
        configure(message.values);
      } else if (message?.type === "wallpaper:shuffle") {
        shuffle();
        refresh();
      }
    });
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    start();
  });
  canvas.addEventListener("webglcontextrestored", start);
  reduced.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  if (inGallery) {
    // Match the embed's first draw before the controls handshake.
    configure(
      {
        shapes: query.get("shapes")?.split(","),
        count: query.has("count") ? Number(query.get("count")) : undefined,
        wide: query.has("wide") ? Number(query.get("wide")) : undefined,
      },
      true
    );
  } else if (initialConfig) configure(initialConfig, true);
  let initialMarkState = seeded ? state : undefined;
  fill(true);
  // Each renderer also runs standalone. A pinned theme needs no theme observer.
  function followTheme() {
    if (["light", "dark"].includes(paper.dataset.theme)) return;
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const parents = [document.body, document.documentElement];
    function pageTheme() {
      for (const el of parents) {
        for (const value of [el.dataset.theme, el.dataset.bsTheme]) {
          if (value === "light" || value === "dark") return value;
        }
        if (el.classList.contains("dark")) return "dark";
        if (el.classList.contains("light")) return "light";
      }
      const scheme = getComputedStyle(paper).colorScheme.replace(/^only | only$/g, "");
      return scheme === "light" || scheme === "dark" ? scheme : dark.matches ? "dark" : "light";
    }
    function syncTheme() {
      const next = pageTheme();
      if (paper.dataset.theme === next) return;
      paper.dataset.theme = next;
      refresh({ relight: true });
    }
    paper.dataset.theme = pageTheme();
    if (inGallery) return;
    const observer = new MutationObserver(syncTheme);
    for (const el of parents)
      observer.observe(el, { attributeFilter: ["data-theme", "data-bs-theme", "class", "style"] });
    dark.addEventListener("change", syncTheme);
    return () => {
      observer.disconnect();
      dark.removeEventListener("change", syncTheme);
    };
  }
  const stopTheme = followTheme();
  if (!inGallery) {
    // Watch only the mount path. Moving a connected host keeps its animation.
    const mount = new MutationObserver((changes) => {
      if (!changes.some((change) => change.removedNodes.length)) return;
      mount.disconnect();
      if (paper.isConnected) return watchParents();
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      reduced.removeEventListener("change", refresh);
      stopTheme?.();
    });
    function watchParents() {
      for (let node = paper.parentNode; node; node = node.parentNode)
        mount.observe(node, { childList: true });
    }
    watchParents();
  }
  start();
})();
