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
  const host = document.querySelector(".gradient-ribbons");
  if (!host) return;

  const query = new URLSearchParams(location.search);
  const inGallery = parent !== window && query.has("preview");
  let initialConfig;
  if (host.dataset.config) {
    try {
      initialConfig = JSON.parse(host.dataset.config);
    } catch (error) {
      console.warn("Invalid Gradient Ribbons configuration.", error);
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
  const ramps = {
    original: [0.21, 0.17, 0.55, 0.57, 0.39, 0.97, 0.41, 0.92, 0.96, 1, 0.42, 0.65, 1, 0.78, 0.49],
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
  const custom = { palette: ["custom"] };
  const ranges = {
    palette: { label: "Palette", options: palettes, ramps, value: "original" },
    low: { label: "Colour A", type: "color", value: "#433780", when: custom },
    high: { label: "Colour B", type: "color", value: "#ffca85", when: custom },
    backgroundLight: { label: "Light background", type: "color", value: "#ebebff" },
    backgroundDark: { label: "Dark background", type: "color", value: "#110e2b" },
    contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    speed: { label: "Speed", min: 0, max: 200, step: 5, value: [100, 100], unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 250, step: 5, value: 100, unit: "%" },
    scale: { label: "Scale", min: 70, max: 135, step: 5, value: [100, 100], unit: "%" },
    thickness: { label: "Thickness", min: 25, max: 150, step: 5, value: [100, 100], unit: "%" },
    count: { label: "Ribbons", min: 1, max: 8, step: 1, value: 5 },
    waves: { label: "Waves", min: 0, max: 1.6, step: 0.1, value: 0.8 },
    amplitude: { label: "Wave height", min: 0, max: 135, step: 5, value: 100, unit: "%" },
    twist: { label: "Twist", min: 0, max: 160, step: 5, value: 100, unit: "%" },
    entry: { label: "Entry tilt", min: -65, max: 65, step: 1, value: 0, unit: "\u00b0" },
    exit: { label: "Exit tilt", min: -65, max: 65, step: 1, value: 0, unit: "\u00b0" },
    bevel: { label: "Edge radius", min: 0, max: 18, step: 1, value: 3, unit: "px" },
    shadow: { label: "Shadow", min: 0, max: 175, step: 5, value: 100, unit: "%" },
    sheen: { label: "Sheen", min: 0, max: 150, step: 5, value: 100, unit: "%" },
  };
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255);
  function ramp() {
    if (settings.palette !== "custom") return ramps[settings.palette];
    const a = rgb(settings.low),
      b = rgb(settings.high);
    return [0, 0.25, 0.5, 0.75, 1].flatMap((t) => a.map((v, i) => v + (b[i] - v) * t));
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, alpha: false });
  let inspected = false,
    paused = inGallery;
  let draw,
    frame,
    time = seeded ? unitRandom() * 24 : 0;
  // Independent normalized paths keep edits and pauses on the same curve.
  function drift(key) {
    // Keep moving across the chosen range without hitting the same two stops.
    const target = (previous) => (previous < 0.5 ? 1 - 0.22 * unitRandom() : 0.22 * unitRandom());
    const interval = () => (key === "speed" ? 8 + 8 * unitRandom() : 25 + 35 * unitRandom());
    let from = unitRandom(),
      to = target(from),
      phase = 0;
    let duration = interval();
    return (dt = 0) => {
      const [lo, hi] = settings[key];
      if (lo === hi) return lo;
      phase += (dt * settings.drift) / (100 * duration);
      if (phase >= 1) {
        phase -= 1;
        from = to;
        to = target(from);
        duration = interval();
      }
      const eased = phase * phase * (3 - 2 * phase);
      return lo + (hi - lo) * (from + (to - from) * eased);
    };
  }
  const speed = drift("speed"),
    zoom = drift("scale"),
    thickness = drift("thickness");

  // A random start and golden-ratio spacing keep even a few ribbons spread across the edge.
  function starts() {
    const offset = unitRandom();
    return Float32Array.from(
      { length: ranges.count.max },
      (_, i) => 0.8 * (((offset + i * 0.618034) % 1) - 0.5) + 0.04 * (unitRandom() - 0.5)
    );
  }
  let anchors = starts();

  const fragment = `
    precision highp float;
    uniform vec2 resolution;
    uniform float time, day, count, contrast;
    uniform vec2 size, tilt;
    uniform vec4 anchors[2];
    uniform vec3 stops[5], shape, finish, background;

    // The projected face vanishes edge-on, but the rounded edge stays visible.
    vec3 silk(vec3 under, vec2 p, float anchor, float curve, float span, vec3 a, vec3 b, float phase) {
      // Mirror the centreline about the viewport centre and fade motion out at both edges.
      float line = mix(anchor, -anchor, p.x);
      float y = (p.y - line) / size.x - 4. * p.x * (1. - p.x) * curve;
      float projected = length(vec2(span, .028));
      float width = projected * size.y;
      float d = abs(y) - width;
      float pixel = 1.2 / (resolution.y * size.x);
      under *= 1. - finish.y * (.3 - .15 * day) * exp(-max(d, 0.) * 19.);
      if (d >= pixel) return under;
      float v = clamp(.5 + .5 * y / width * (span / projected), 0., 1.);
      float sweep = .5 + .5 * sin(3.8 * p.x + phase);
      vec3 tint = mix(a, b, smoothstep(0., 1., .62 * sweep + .38 * v));
      float light = .26 * v + .24 * smoothstep(0., .16, width);
      vec3 face = tint * (.52 + light) + .14 * pow(v, 5.);
      face = mix(face, tint * (.84 + .16 * v) + .08 * v, day);
      float radius = min(finish.x / size.x, width);
      float rim = 1. - smoothstep(0., max(radius,pixel), abs(d));
      face += finish.z * (.08 + .17 * sweep) * rim * step(pixel*.1,radius);
      return mix(under, face, (.91 - .12 * day) * (1. - smoothstep(-pixel, pixel, d)));
    }

    void main() {
      vec2 p = gl_FragCoord.xy / resolution;
      float x = p.x;
      float t = time;
      float glow = exp(-2.8 * distance(p, vec2(.24 + .16 * sin(t), .64)));
      vec3 color = background + glow * mix(vec3(.305,.155,.31), vec3(.08,-.04,-.23), day);
      vec3 indigo=stops[0], violet=stops[1], ice=stops[2], rose=stops[3], amber=stops[4];
      // Ease extreme tilts before they push the whole bundle off screen.
      float bend = x*(1.-x)*(tilt.x*(1.-x) - tilt.y*x);
      p.y -= .5 + bend * inversesqrt(1. + 9.*bend*bend);
      float u = shape.x*x;
      float a = shape.y;
      float q = shape.z;
      if(count>5.) color = silk(color,p,anchors[1].y,.28+.09*a*sin(u-.31*t),.12*cos(q*(3.8*x+.4*t)),violet,ice,.6*t);
      if(count>6.) color = silk(color,p,anchors[1].z,.15+.12*a*cos(u+.65*t),.13*sin(1.57+q*(4.*x-.36*t)),rose,ice,.3*t);
      if(count>7.) color = silk(color,p,anchors[1].w,-.16-.15*a*sin(u-.6*t),.17*cos(q*(5.*x+.42*t)),indigo,rose,.8*t);
      color = silk(color,p,anchors[0].x,.18+.11*a*sin(u+.76*t),.17*cos(q*(3.1*x-.51*t-.25)),amber,rose,1.+t);
      if(count>1.) color = silk(color,p,anchors[0].y,.09+.14*a*cos(u+.48*t+.1),.2*cos(q*(3.6*x+.58*t-1.170796)),rose,violet,2.-t);
      if(count>2.) color = silk(color,p,anchors[0].z,-.14*a*sin(u-.56*t-.3),.18*cos(q*(3.8*x+.34*t-.9)),violet,indigo,.4*t);
      if(count>3.) color = silk(color,p,anchors[0].w,-.09-.105*a*sin(u+.41*t+.1),.14*cos(q*(4.2*x-.33*t-1.490796)),ice,violet,3.+.5*t);
      if(count>4.) color = silk(color,p,anchors[1].x,-.24-.13*a*sin(u-.35*t+.2),.22*cos(q*(2.5*x-.21*t+.3)),indigo,ice,4.-.7*t);
      color = mix(background, color, contrast);
      gl_FragColor = vec4(color,1.);
    }
  `;

  function renderer() {
    const program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}");
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name) => gl.getUniformLocation(program, name);
    const resolution = uniform("resolution");
    const size = uniform("size");
    const clock = uniform("time");
    const theme = uniform("day");
    return (dt, day) => {
      if (day !== undefined) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(resolution, canvas.width, canvas.height);
        gl.uniform1f(theme, Number(day));
        gl.uniform4fv(uniform("anchors[0]"), anchors);
        gl.uniform3fv(uniform("stops[0]"), ramp());
        gl.uniform3fv(uniform("background"), rgb(day ? settings.backgroundLight : settings.backgroundDark));
        gl.uniform1f(uniform("count"), settings.count);
        gl.uniform1f(uniform("contrast"), settings.contrast / 100);
        const slope = (degrees) =>
          Math.tan((degrees * Math.PI) / 180) * Math.min(2, canvas.width / canvas.height);
        gl.uniform2f(uniform("tilt"), slope(settings.entry), slope(settings.exit));
        gl.uniform3f(
          uniform("shape"),
          settings.waves * 2 * Math.PI,
          settings.amplitude / 100,
          settings.twist / 100
        );
        gl.uniform3f(
          uniform("finish"),
          settings.bevel / innerHeight,
          settings.shadow / 100,
          settings.sheen / 100
        );
      }
      time += dt * 0.0023 * speed(dt);
      gl.uniform2f(size, zoom(dt) / 100, thickness(dt) / 100);
      gl.uniform1f(clock, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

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
    if (document.hidden) return;
    const light = host.dataset.theme === "light";
    canvas.hidden = !draw;
    if (!draw) return;
    const scale =
      (1 - 0.15 * quality) * Math.min(devicePixelRatio, 1.5, Math.sqrt(4000000 / (innerWidth * innerHeight)));
    const w = Math.max(1, Math.floor(innerWidth * scale)),
      h = Math.max(1, Math.floor(innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    draw(0, light);
    if (
      !paused &&
      !reduced.matches &&
      settings.contrast &&
      (settings.speed[1] ||
        (settings.drift && [settings.scale, settings.thickness].some(([lo, hi]) => lo !== hi)))
    ) {
      startAnimation(draw);
    }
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
      const step = Math.min(1, range.step);
      const clamp = (n) => Math.max(range.min, Math.min(range.max, Math.round(n / step) * step));
      if (Array.isArray(range.value)) {
        const pair = Array.isArray(value) ? value : [value, value];
        if (pair.length === 2 && pair.every(Number.isFinite))
          settings[key] = pair.map(clamp).sort((a, b) => a - b);
      } else if (Number.isFinite(value)) settings[key] = clamp(value);
    }
    if (typeof values.paused === "boolean") paused = values.paused;
    if (["light", "dark"].includes(values.theme)) host.dataset.theme = values.theme;
  }

  function describe() {
    const hidden = draw ? [] : Object.keys(ranges);
    parent.postMessage({ type: "wallpaper:controls", ranges, hidden, motion: !!draw, shuffle: !!draw }, "*");
  }

  function start() {
    draw = null;
    if (gl && !gl.isContextLost()) {
      try {
        draw = renderer();
      } catch (error) {
        console.warn("Gradient Ribbons is using CSS.", error);
      }
    }
    refresh();
    if (inspected) describe();
  }

  if (inGallery) {
    window.addEventListener("message", ({ source, data }) => {
      if (source !== parent) return;
      if (data?.type === "wallpaper:sample") {
        parent.postMessage(
          { type: "wallpaper:samples", samples: { speed: speed(), scale: zoom(), thickness: thickness() } },
          "*"
        );
        return;
      }
      if (data?.type === "wallpaper:inspect") {
        inspected = true;
        describe();
        return;
      }
      if (data?.type === "wallpaper:configure" && data.values) configure(data.values);
      else if (data?.type === "wallpaper:shuffle") {
        time = unitRandom() * 24;
        anchors = starts();
      } else return;
      refresh();
    });
  }

  if (initialConfig) configure(initialConfig);
  host.append(canvas);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    start();
  });
  canvas.addEventListener("webglcontextrestored", start);
  addEventListener("resize", refresh);
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  // Each renderer also runs standalone. A pinned theme needs no theme observer.
  function followTheme() {
    if (["light", "dark"].includes(host.dataset.theme)) return;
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
      const scheme = getComputedStyle(host).colorScheme.replace(/^only | only$/g, "");
      return scheme === "light" || scheme === "dark" ? scheme : dark.matches ? "dark" : "light";
    }
    function syncTheme() {
      const next = pageTheme();
      if (host.dataset.theme === next) return;
      host.dataset.theme = next;
      refresh();
    }
    host.dataset.theme = pageTheme();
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
      if (host.isConnected) return watchParents();
      cancelAnimationFrame(frame);
      removeEventListener("resize", refresh);
      document.removeEventListener("visibilitychange", refresh);
      reduced.removeEventListener("change", refresh);
      stopTheme?.();
    });
    function watchParents() {
      for (let node = host.parentNode; node; node = node.parentNode) mount.observe(node, { childList: true });
    }
    watchParents();
  }
  start();
})();
