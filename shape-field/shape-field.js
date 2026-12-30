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
  const root = document.querySelector(".shape-field");
  if (!root) return;

  const query = new URLSearchParams(location.search);
  const inGallery = parent !== window && query.has("preview");
  let initialConfig;
  if (root.dataset.config) {
    try {
      initialConfig = JSON.parse(root.dataset.config);
    } catch (error) {
      console.warn("Invalid Shape Field configuration.", error);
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

  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  const isDark = () => root.dataset.theme === "dark";
  let draw;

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
    speed: { label: "Speed", min: 10, max: 300, step: 5, value: [100, 100], unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    motion: { label: "Sheet motion", min: 0, max: 180, step: 5, value: 100, unit: "%" },
    depth: { label: "Depth", min: 0, max: 180, step: 5, value: [100, 100], unit: "%" },
    scale: { label: "Scale", min: 30, max: 200, step: 5, value: [100, 100], unit: "%" },
    grain: { label: "Grain", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    count: { label: "Impressions", min: 0, max: 10, step: 1, value: 5 },
  };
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
  let paused = inGallery; // Wait for the gallery’s first configuration before advancing.
  let inspected = false;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Initial [progress, vertical position] pairs spread the moving relief
  // over the whole composition while the first set of paths gets underway.
  const starts = [
    [0.26, 0.58],
    [0.61, 0.83],
    [0.39, 0.34],
    [0.77, 0.17],
    [0.49, 0.71],
  ];
  // Reserve eight vectors for screen, motion and palette uniforms.
  const count = gl
    ? Math.min(ranges.count.max, Math.floor((gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) - 8) / 2))
    : 0;
  const vertex = `
    attribute vec2 position;

    void main() {
      gl_Position = vec4(position, 0., 1.);
    }
  `;

  const fragment = `
    precision highp float;
    uniform vec4 tintA, tintB;
    uniform vec4 screen;
    uniform vec4 motion[5];
    uniform vec4 placement[${count}];
    uniform vec4 profile[${count}];

    // Palette values are in 8-bit units, including the light falling on the paper.
    vec3 tone(vec3 day, vec3 night) {
      return mix(day, night, screen.z);
    }

    vec2 size;
    float pixel;

    // Signed distance from a tilted edge. The pivot stays fixed as it turns.
    float cut(vec2 uv, vec2 pivot, float slope, vec4 pose) {
      vec2 n = normalize(vec2(-slope * size.y, size.x));
      vec2 p = (uv - pivot) * size;
      return dot(p, n) + pose.x * .078 * dot(p, vec2(n.y, -n.x)) + pose.y * 42.;
    }

    // Circle centres are relative to the middle of the sheet in paper units.
    float arc(vec2 uv, vec4 pose) {
      return length((uv - .5) * size - pose.xy) - pose.w;
    }

    // Negative distance is on the sheet. When a sheet sinks below the surface,
    // the shadow migrates to the inside of the cut.
    vec3 relief(vec3 below, vec3 face, float d, float lift, float glint) {
      float coverage = 1. - smoothstep(-pixel, pixel, d);
      float height = abs(lift);
      float shadowSide = lift > 0. ? 1. - coverage : coverage;
      float gap = abs(d);
      float contact = exp(-gap / (2. + 7. * height));
      float soft = exp(-gap / (12. + 29. * height));
      float shadow = shadowSide * height * (.33 * contact + .67 * soft);
      float rim = 1. - smoothstep(.12, .84 + pixel, abs(d + .55));

      vec3 color = mix(below, face, coverage);
      color -= tone(vec3(42., 40., 38.), vec3(24., 25., 28.)) * shadow;
      color += tone(vec3(28., 29., 32.), vec3(29., 31., 36.)) * rim * glint;
      return color;
    }

    // A passing pressure point raises a corner or a curved ridge. Both ends
    // taper back into the sheet, so the same surface continues beyond the cut.
    float impression(vec2 uv, vec4 transform, vec4 shape) {
      vec2 p = (uv - transform.xy) * size;
      float falloff = dot(p, p) * shape.y;
      if (falloff >= 1.) return 0.;
      vec2 q = vec2(dot(p, transform.zw), dot(p, vec2(-transform.w, transform.z)));
      float d;
      if (shape.z > 0.) {
        d = length(q + vec2(shape.z, 0.)) - shape.z;
      } else {
        vec2 sides = (q.x + vec2(q.y, -q.y)) * .707107;
        d = length(max(sides, 0.)) + min(max(sides.x, sides.y), 0.);
      }

      float depth = abs(shape.x) * (1. - smoothstep(.0, 1., falloff));
      float side = d * sign(shape.x);
      float blur = 1. + shape.w * max(0., 1. - depth);
      float shadow = smoothstep(-blur, blur, side);
      float penumbra = exp(-abs(d) / (24. + 51. * depth));
      float glint = 1. - smoothstep(0., 1.2 + pixel, abs(side + 1.));
      return depth * (penumbra * (9. - 34. * shadow) + 21. * glint);
    }

    float grain(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z) - .5;
    }

    void main() {
      vec2 resolution = screen.xy;
      vec2 uv = gl_FragCoord.xy / resolution;
      uv.y = 1. - uv.y;
      // Transpose the composition for portrait. Distances stay isotropic.
      bool portrait = resolution.x < resolution.y;
      if (portrait) uv = uv.yx;
      pixel = 1672. / max(resolution.x, resolution.y);
      size = (portrait ? resolution.yx : resolution) * pixel;

      vec3 pearl = tone(vec3(239., 234., 231.), vec3(35., 39., 47.));
      vec3 bone  = tone(vec3(244., 235., 227.), vec3(53., 50., 53.));
      vec3 mist  = tone(vec3(209., 213., 221.), vec3(23., 31., 43.));
      if (tintA.w > .5) {
        float night = screen.z;
        mist = mix(115. + 134. * tintA.rgb, 12. + 86. * tintA.rgb, night);
        bone = mix(115. + 134. * tintB.rgb, 12. + 86. * tintB.rgb, night);
        pearl = mix(mist, bone, .5);
      }

      // A cool base with warm light reflected up the leading edge of the arc.
      float bowl = arc(uv, motion[0]);
      float bounce = exp(-abs(bowl) / 183.);
      // Main sheet. A long, shallow bow keeps the cut from feeling rigid.
      vec2 normal = motion[3].xy;
      vec2 point = (uv - .5) * size;
      float along = dot(point, vec2(normal.y, -normal.x)) / 1672.;
      float edge = dot(point, normal) - motion[3].w - 44. * along * along;
      float sheetLift = .82 + .38 * motion[3].z;
      float disc = arc(uv, motion[4]);
      float discLift = .90 + .54 * motion[4].z;
      vec3 color = vec3(0.);
      // Opaque sheets completely cover the ones behind them.
      if (disc > -pixel && bowl > -pixel) {
        if (edge > -pixel) {
          color = mix(mist, pearl, .21 + .69 * bounce);
          color += vec3(7., 2., -2.) * bounce;
          color -= 9. * smoothstep(.6, 1., uv.x) * (1. - uv.y);

          // Two sheets slipping past one another at the far corner.
          float ledge = cut(uv, vec2(.875, .227), motion[1].w, motion[1]);
          float reach = smoothstep(.30, .94, uv.x);
          vec3 underside = mix(pearl, bone, .35) - 8. * reach;
          color = relief(color, mix(color, underside, reach), ledge,
                         (.53 + .41 * motion[1].z) * reach, reach);

          float corner = cut(uv, vec2(.89, .104), motion[2].w, motion[2]);
          vec3 fold = mix(pearl, mist, .28) - 12. * (1. - smoothstep(0., .24, uv.y));
          color = relief(color, fold, corner, .65 + .52 * motion[2].z, .69);
        }
        float offset = along + .13;
        float light = exp(-12. * offset * offset);
        vec3 sheet = pearl + mix(-13., 2., light) * (1. - .65 * uv.y);
        sheet = mix(sheet, mist, .48 * smoothstep(.55, 1.1, uv.y));
        sheet += vec3(12., 8., 5.) * exp(-abs(edge) / 42.);
        color = relief(color, sheet, edge, sheetLift, 1.);

        // The lower-left corner of that plane flares into a narrow second lip.
        float lip = cut(uv, vec2(.17, .87), -.76, motion[1] * .48);
        float fade = (1. - smoothstep(.09, .36, uv.x)) * smoothstep(0., 6., -edge);
        color = relief(color, color, lip, fade * (.51 + .43 * motion[1].y), fade);
      }

      if (bowl > -pixel) {
        vec3 cap = mix(pearl, bone, .55) - 6. + 10. * exp(-abs(disc) / 80.);
        color = relief(color, cap, disc, discLift, .90);
      }

      // The opposite arc presses into the stock. Reflected light grazes its edge.
      vec3 inset = mix(mist, pearl, clamp(1.55 - 1.5 * uv.x, 0., 1.));
      inset += tone(vec3(10., 6., 2.), vec3(14., 12., 11.)) * bounce;
      float bowlLift = -.18 + .53 * motion[0].z;
      color = relief(color, inset, bowl, bowlLift, 1.14);

      // Release the pressure at exposed sheet edges. The same impression
      // falls slightly farther down the surface on a lower sheet.
      float seam = min(abs(edge), min(abs(disc), abs(bowl)));
      float drop = smoothstep(-pixel, pixel, edge) * sheetLift
                 - smoothstep(-pixel, pixel, -disc) * discLift
                 - smoothstep(-pixel, pixel, -bowl) * bowlLift;
      vec2 surface = uv - vec2(8., 13.) * drop / size;
      float pressure = 0.;
      for (int i = 0; i < ${count}; ++i) {
        if (profile[i].y == 0.) break; // Active slots always have positive inverse span.
        if (profile[i].x != 0.) pressure += impression(surface, placement[i], profile[i]);
      }
      pressure *= .22 + .78 * smoothstep(0., 74., seam);
      color += pressure * tone(vec3(1., .95, .89), vec3(.70, .73, .80));

      if (screen.w > 0.) {
        // Fixed grain in screen space avoids crawling noise at very low speeds.
        vec2 p = gl_FragCoord.xy;
        float fibre = grain(floor(vec2(.37 * p.x - .52 * p.y, .31 * p.x + .26 * p.y)));
        color += (grain(p) + .64 * fibre) * mix(7., 4., screen.z) * screen.w;
      }
      if (tintB.w != 1.) color = mix(pearl, color, tintB.w);
      gl_FragColor = vec4(color / 255., 1.);
    }
  `;

  function createRenderer() {
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const tintA = gl.getUniformLocation(program, "tintA");
    const tintB = gl.getUniformLocation(program, "tintB");
    const screen = gl.getUniformLocation(program, "screen");
    const motion = gl.getUniformLocation(program, "motion[0]");
    const placement = gl.getUniformLocation(program, "placement[0]");
    const profile = gl.getUniformLocation(program, "profile[0]");
    return (refreshScreen = false) => {
      if (refreshScreen) {
        const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
        const [coolTint, warmTint] = paperTints();
        gl.uniform4f(tintA, ...coolTint, Number(settings.palette !== "original"));
        gl.uniform4f(tintB, ...warmTint, settings.contrast / 100);
        gl.viewport(0, 0, w, h);
        gl.uniform4f(screen, w, h, Number(isDark()), settings.grain / 100);
      }
      if (refreshScreen || sheetMoves()) gl.uniform4fv(motion, pose);
      if (hasImpressions()) gl.uniform4fv(placement, positions);
      if (refreshScreen || hasImpressions()) gl.uniform4fv(profile, shapes);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // Independent translation, rotation and height channels. Beat frequencies
  // chosen on load keep the whole arrangement from repeating in lockstep.
  const pose = new Float32Array(5 * 4);
  const channels = [];
  function newChannel() {
    const rate = (2 * Math.PI) / (52 + unitRandom() * 61);
    const phase = 2 * Math.PI * unitRandom();
    return (t) => 0.68 * Math.sin(t * rate + phase) + 0.32 * Math.sin(t * rate * 1.83 - phase);
  }

  // Stagger the passes across the long axis. A new path only starts once
  // its predecessor has settled completely flat.
  const positions = new Float32Array(count * 4);
  const shapes = new Float32Array(count * 4);
  const between = (min, max) => min + unitRandom() * (max - min);
  const factor = ([lo, hi], t = 0.5) => (lo + (hi - lo) * t) / 100;
  function newPass() {
    const direction = between(0, 2 * Math.PI);
    return {
      age: 0,
      duration: between(42, 74),
      pace: unitRandom(),
      depth: unitRandom(),
      scale: unitRandom(),
      offset: between(0.1, 0.9),
      y: between(0.12, 0.88),
      dx: 0.34 * Math.cos(direction),
      dy: 0.55 * Math.sin(direction),
      angle: (Math.floor(unitRandom() * 8) * Math.PI) / 4,
      turn: between(-0.75, 0.75),
      lift: between(0.55, 0.94) * (unitRandom() < 0.5 ? -1 : 1),
      radius: unitRandom() < 0.5 ? 0 : between(330, 940),
      span: between(350, 570),
      softness: between(4, 17),
    };
  }

  // Choose an edge direction and place the circular boundary inside the
  // viewport. Use the current aspect ratio to keep the same layout on resize.
  let seamAngle, seamOffset, arcs;
  function layout() {
    const aspect = Math.min(canvas.width, canvas.height) / Math.max(canvas.width, canvas.height);
    const reach = (x, y) => 836 * (Math.abs(x) + aspect * Math.abs(y));
    for (const { slot, x, y, radius, inset } of arcs) {
      const distance = radius + reach(x, y) * inset;
      pose[slot] = distance * x + 63 * pose[slot];
      pose[slot + 1] = distance * y + 63 * pose[slot + 1];
      pose[slot + 3] = radius;
    }
    const angle = seamAngle + 0.078 * pose[12];
    pose[12] = Math.cos(angle);
    pose[13] = Math.sin(angle);
    pose[15] = seamOffset * reach(pose[12], pose[13]) + 42 * pose[15];
  }

  const passes = [];
  let initialPassState;
  function shuffle() {
    elapsed = 0;
    passes.length = 0;
    shapes.fill(0);
    seamAngle = between(0, 2 * Math.PI);
    seamOffset = between(-0.32, 0.32);
    const direction = between(0, 2 * Math.PI);
    arcs = [0, 16].map((slot) => {
      const angle = slot ? direction + between(1.5, 4.8) : direction;
      return {
        slot,
        x: Math.cos(angle),
        y: Math.sin(angle),
        radius: between(270, 1550),
        inset: between(0.08, 0.64),
      };
    });
    pose[7] = between(-1.9, -0.45);
    pose[11] = between(0.45, 1.9);
    for (let i = 0; i < pose.length; i++) {
      if (i !== 7 && i !== 11 && i !== 3 && i !== 19) channels[i] = newChannel();
    }
    root.style.setProperty("--cut", seamAngle + "rad");
    root.style.setProperty("--cap", between(42, 87) + "%");
    root.style.setProperty("--bowl", between(28, 76) + "%");
    initialPassState = seeded ? state : undefined;
  }

  const sheetMoves = () => settings.motion > 0 && settings.drift > 0;
  const hasImpressions = () => settings.count > 0 && settings.depth[1] > 0;

  function update(dt) {
    elapsed += (dt * factor(settings.speed) * settings.drift) / 100;
    // A fixed sheet still needs its initial pose and any resize or settings edits.
    if (!dt || sheetMoves()) {
      channels.forEach((channel, i) => {
        pose[i] = channel(elapsed) * (settings.motion / 100);
      });
      layout();
    }
    updateImpressions(dt);
  }

  function updateImpressions(dt) {
    const active = Math.min(count, settings.count);
    // Before playback, the final count alone determines the seeded layout.
    if (dt) initialPassState = undefined;
    else if (initialPassState !== undefined && passes.length !== active) {
      state = initialPassState;
      passes.length = 0;
      shapes.fill(0);
    }
    const visible = hasImpressions();
    if (!visible && !dt) shapes.fill(0);
    if (passes.length > active) {
      passes.length = active;
      shapes.fill(0, active * 4);
    }
    while (passes.length < active) {
      const i = passes.length;
      const pass = newPass();
      if (i < starts.length) [pass.age, pass.y] = starts[i];
      else pass.age = between(0.15, 0.85);
      passes.push(pass);
    }
    for (let i = 0; i < active; i++) {
      let pass = passes[i];
      pass.age += (dt * factor(settings.speed, pass.pace)) / pass.duration;
      if (pass.age >= 1) pass = passes[i] = newPass();
      // Keep time and seeded replacements in sync while depth is zero.
      if (!visible) continue;
      const t = pass.age - 0.5;
      const angle = pass.angle + t * pass.turn;
      const j = i * 4;
      // Resolve the lane against the current count, even for passes made before a count edit.
      positions[j] = (i + pass.offset) / active + pass.dx * t;
      positions[j + 1] = pass.y + pass.dy * t;
      positions[j + 2] = Math.cos(angle);
      positions[j + 3] = Math.sin(angle);
      shapes[j] = pass.lift * Math.sin(Math.PI * pass.age) ** 2 * factor(settings.depth, pass.depth);
      const scale = factor(settings.scale, pass.scale);
      const span = pass.span * scale;
      shapes[j + 1] = 1 / (span * span);
      shapes[j + 2] = pass.radius * scale;
      shapes[j + 3] = pass.softness;
    }
  }

  let frame;
  let elapsed = 0;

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
      if (fps < 60 || quality) return;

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

  function refresh() {
    cancelAnimationFrame(frame);
    if (!draw) {
      root.style.setProperty("--pace", factor(settings.speed));
      root.style.setProperty("--playback", paused || document.hidden ? "paused" : "running");
      return;
    }
    if (document.hidden) return;

    const { clientWidth: w, clientHeight: h } = root;
    if (!w || !h) return;
    // Bound fill rate on high-DPI and ultra-wide displays.
    const scale = (1 - 0.15 * quality) * Math.min(devicePixelRatio, 2, Math.sqrt(4_000_000 / (w * h)));
    const width = Math.max(1, Math.round(w * scale));
    const height = Math.max(1, Math.round(h * scale));
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
    }
    update(0);
    draw(true);
    const moving = sheetMoves() || hasImpressions();
    if (moving && settings.contrast && !paused && !reduced.matches) {
      startAnimation((dt) => {
        update(dt);
        draw();
      });
    }
  }

  function start() {
    if (!gl || count < 5) return;
    try {
      draw = createRenderer();
      root.append(canvas);
      resize.observe(root);
    } catch (error) {
      console.warn("Shape Field is using the CSS background.", error);
      canvas.remove();
      draw = null;
    }
  }

  // The initial resize notification also draws the first frame.
  const resize = new ResizeObserver(refresh);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    resize.disconnect();
    cancelAnimationFrame(frame);
    canvas.remove();
    draw = null;
    refresh();
    if (inspected) describe();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    start();
    if (inspected) describe();
  });
  reduced.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  function describe() {
    const hidden = draw ? [] : Object.keys(ranges).filter((key) => key !== "speed");
    const controls = { ...ranges, count: { ...ranges.count, max: count || ranges.count.max } };
    parent.postMessage({ type: "wallpaper:controls", ranges: controls, hidden }, "*");
  }

  function configure(values) {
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
      const clamp = (n) => Math.max(range.min, Math.min(range.max, Math.round(n)));
      if (Array.isArray(range.value)) {
        const pair = Array.isArray(value) ? value : [value, value];
        if (pair.length === 2 && pair.every(Number.isFinite))
          settings[key] = pair.map(clamp).sort((a, b) => a - b);
      } else if (Number.isFinite(value)) settings[key] = clamp(value);
    }
    if (typeof values.paused === "boolean") paused = values.paused;
    if (["dark", "light"].includes(values.theme)) root.dataset.theme = values.theme;
  }

  if (inGallery) {
    window.addEventListener("message", ({ source, data }) => {
      if (source !== parent) return;
      if (data?.type === "wallpaper:sample") {
        const samples = { speed: [], depth: [], scale: [] };
        if (sheetMoves() || !draw) samples.speed.push(100 * factor(settings.speed));
        if (draw)
          for (const pass of passes) {
            samples.speed.push(100 * factor(settings.speed, pass.pace));
            samples.depth.push(100 * factor(settings.depth, pass.depth));
            samples.scale.push(100 * factor(settings.scale, pass.scale));
          }
        parent.postMessage({ type: "wallpaper:samples", samples }, "*");
        return;
      }
      if (data?.type === "wallpaper:inspect") {
        inspected = true;
        describe();
        return;
      }
      if (data?.type === "wallpaper:configure" && data.values) configure(data.values);
      else if (data?.type === "wallpaper:shuffle") shuffle();
      else if (data?.type === "wallpaper:theme") {
        const previous = isDark();
        configure(data);
        if (previous === isDark()) return;
      } else return;
      refresh();
    });
  }
  if (initialConfig) configure(initialConfig);
  shuffle();
  // Each renderer also runs standalone. A pinned theme needs no theme observer.
  function followTheme() {
    if (["light", "dark"].includes(root.dataset.theme)) return;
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
      const scheme = getComputedStyle(root).colorScheme.replace(/^only | only$/g, "");
      return scheme === "light" || scheme === "dark" ? scheme : dark.matches ? "dark" : "light";
    }
    function syncTheme() {
      const next = pageTheme();
      if (root.dataset.theme === next) return;
      root.dataset.theme = next;
      refresh();
    }
    root.dataset.theme = pageTheme();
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
      if (root.isConnected) return watchParents();
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      reduced.removeEventListener("change", refresh);
      stopTheme?.();
    });
    function watchParents() {
      for (let node = root.parentNode; node; node = node.parentNode) mount.observe(node, { childList: true });
    }
    watchParents();
  }
  start();
  if (!draw) refresh();
})();
