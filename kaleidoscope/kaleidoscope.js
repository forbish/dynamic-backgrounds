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
  const host = document.querySelector(".kaleidoscope");
  if (!host) return;

  const query = new URLSearchParams(location.search);
  const inGallery = parent !== window && query.has("preview");
  let initialConfig;
  if (host.dataset.config) {
    try {
      initialConfig = JSON.parse(host.dataset.config);
    } catch (error) {
      console.warn("Invalid Kaleidoscope configuration.", error);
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
  const originalPreview = [1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0];
  const ranges = {
    palette: {
      label: "Palette",
      options: palettes,
      ramps: { original: originalPreview, ...ramps },
      value: "original",
    },
    low: { label: "Colour A", type: "color", value: "#597bad", when: { palette: ["custom"] } },
    high: { label: "Colour B", type: "color", value: "#ffac75", when: { palette: ["custom"] } },
    contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    speed: { label: "Speed", min: 5, max: 250, step: 5, value: [100, 100], unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    scale: { label: "Scale", min: 25, max: 350, step: 5, value: [100, 100], unit: "%" },
    hue: { label: "Hue", min: 0, max: 360, step: 1, value: [0, 0], unit: "\u00b0" },
    saturation: { label: "Saturation", min: 0, max: 200, step: 5, value: [100, 100], unit: "%" },
    brightness: { label: "Intensity", min: 10, max: 200, step: 5, value: 100, unit: "%" },
    blur: { label: "Blur", min: 0, max: 3, step: 0.25, value: 0, unit: "px" },
    folds: { label: "Folds", min: 1, max: 14, step: 1, value: 8 },
    layers: { label: "Layers", min: 1, max: 20, step: 1, value: 12 },
  };
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255);
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    zIndex: "-1",
    pointerEvents: "none",
  });
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false, alpha: false });
  let draw,
    frame,
    inspected = false;
  let time = seeded ? unitRandom() * 120 : 0,
    paused = inGallery; // Wait for the gallery’s first configuration before advancing.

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
    scale = drift("scale");
  const hue = drift("hue"),
    saturation = drift("saturation");

  const fragment = `
    precision highp float;
    uniform vec2 r;
    uniform vec2 clock;
    uniform vec4 pattern; // zoom, fold count, layers, hue offset
    uniform vec4 tintA, tintB;
    uniform vec3 stops[5];
    vec3 paletteAt(float t) {
      if (tintA.w < 1.5) return mix(tintA.rgb, tintB.rgb, t);
      vec3 c = mix(stops[0], stops[1], clamp(4.*t, 0., 1.));
      c = mix(c, stops[2], clamp(4.*t-1., 0., 1.));
      c = mix(c, stops[3], clamp(4.*t-2., 0., 1.));
      return mix(c, stops[4], clamp(4.*t-3., 0., 1.));
    }
    uniform vec3 tone;    // saturation, intensity, light mode
    vec3 hsv(float h, float s, float v) {
      vec3 c = clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1., 0., 1.);
      return v * mix(vec3(1), c, s);
    }
    void main() {
      vec2 uv = gl_FragCoord.xy/r - 0.5;
      uv.x *= r.x/r.y;
      uv /= pattern.x;
      mat2 rot = mat2(0.951, -0.309, 0.309, 0.951);
      for (int i=0; i<14; i++) {
        if (float(i) >= pattern.y) break;
        uv = abs(uv*rot);
      }
      float d = 0.0;
      float t = clock.x;
      float x = uv.y*4. + sin(uv.x*8.+t);
      float y = uv.x*12. + sin(uv.y*16.+t);
      for (int i=0; i<20; i++) {
        if (float(i) >= pattern.z) break;
        float fi = float(i);
        float v = sin(x + fi*0.125-t) + sin(y + fi*0.25+t);
        d += smoothstep(0.08, 0.32, v) - smoothstep(0.16, 0.24, v);
      }
      // Uninked pixels need only the paper colour and final contrast.
      vec3 paper = vec3(.965, .96, .99);
      vec3 result = paper * tone.z;
      float ink = max(0., d * tone.y);
      if (ink > 0.) {
        float base = atan(uv.y, uv.x)*0.159 + uv.x*3. + uv.y*2.;
        float hue = base - clock.y;
        vec3 colour;
        if (tintA.w > .5) {
          float phase = .5 + .5 * cos(6.2831853 * (hue + pattern.w));
          colour = paletteAt(phase);
          colour = mix(vec3(dot(colour, vec3(.299,.587,.114))), colour, 2. * tone.x);
        } else {
          float shimmer = sin((base - t*0.5) * 12.) * 0.5 + 0.5;
          colour = hsv(hue + pattern.w, tone.x * shimmer, 1.);
        }
        vec3 day = paper - (1. - .75 * colour) * min(1., ink);
        result = mix(colour * ink, day, tone.z);
      }
      if (tintB.w != 1.) result = mix(vec3(mix(.12,.88,tone.z)), result, tintB.w);
      gl_FragColor = vec4(result, 1.);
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
    const resolution = gl.getUniformLocation(program, "r");
    const clock = gl.getUniformLocation(program, "clock");
    const pattern = gl.getUniformLocation(program, "pattern");
    const stops = gl.getUniformLocation(program, "stops[0]");
    const tintA = gl.getUniformLocation(program, "tintA");
    const tintB = gl.getUniformLocation(program, "tintB");
    const tone = gl.getUniformLocation(program, "tone");
    let light, varyPattern, varyTone;
    return (dt, scheme) => {
      const update = scheme !== undefined;
      if (update) {
        const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
        const colours = ramps[settings.palette];
        if (colours) gl.uniform3fv(stops, colours);
        gl.uniform4f(tintA, ...rgb(settings.low), colours ? 2 : Number(settings.palette === "custom"));
        gl.uniform4f(tintB, ...rgb(settings.high), settings.contrast / 100);
        gl.viewport(0, 0, w, h);
        gl.uniform2f(resolution, w, h);
        light = scheme;
        varyPattern =
          settings.drift && (settings.scale[0] !== settings.scale[1] || settings.hue[0] !== settings.hue[1]);
        varyTone = settings.drift && settings.saturation[0] !== settings.saturation[1];
      }
      if (update || varyPattern) {
        gl.uniform4f(pattern, scale(dt) / 100, settings.folds, settings.layers, hue(dt) / 360);
      }
      if (update || varyTone) {
        gl.uniform3f(tone, saturation(dt) / 200, settings.brightness / 100, Number(light));
      }
      // Keep sub-frame precision in the shader after hours of continuous motion.
      gl.uniform2f(clock, time % (2 * Math.PI), (time * 0.5) % 1);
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
    canvas.style.filter = settings.blur ? "blur(" + settings.blur + "px)" : "none";
    if (!draw) {
      canvas.style.background =
        "repeating-conic-gradient(from " +
        (hue() + time * 20) +
        "deg, " +
        (light ? "#f6f1ff, #95c4ed, #d9bbfa, #f6f1ff" : "#151026, #38296e, #245780, #151026") +
        " " +
        360 / settings.folds +
        "deg)";
      return;
    }
    canvas.style.background = "";
    const scale =
      (1 - 0.15 * quality) * Math.min(devicePixelRatio, 1.5, Math.sqrt(4000000 / (innerWidth * innerHeight)));
    const w = Math.max(1, Math.floor(innerWidth * scale)),
      h = Math.max(1, Math.floor(innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    draw(0, light);
    if (settings.contrast && !paused && !reduced.matches) {
      startAnimation((dt) => {
        time += (dt * speed(dt)) / 200;
        draw(dt);
      });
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
    const hidden = draw
      ? []
      : [
          "scale",
          "speed",
          "drift",
          "layers",
          "saturation",
          "brightness",
          "palette",
          "low",
          "high",
          "contrast",
        ];
    parent.postMessage({ type: "wallpaper:controls", ranges, hidden, motion: !!draw }, "*");
  }

  function start() {
    draw = null;
    if (gl && !gl.isContextLost()) {
      try {
        draw = renderer();
      } catch (error) {
        console.warn("Kaleidoscope is using CSS.", error);
      }
    }
    refresh();
    if (inspected) describe();
  }

  if (inGallery) {
    window.addEventListener("message", ({ source, data }) => {
      if (source !== parent) return;
      if (data?.type === "wallpaper:sample") {
        const samples = { hue: hue() };
        if (draw) Object.assign(samples, { speed: speed(), scale: scale(), saturation: saturation() });
        parent.postMessage({ type: "wallpaper:samples", samples }, "*");
        return;
      }
      if (data?.type === "wallpaper:inspect") {
        inspected = true;
        describe();
        return;
      }
      if (data?.type === "wallpaper:configure" && data.values) configure(data.values);
      else if (data?.type === "wallpaper:shuffle") time = unitRandom() * 120;
      else return;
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
