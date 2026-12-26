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
    try { initialConfig = JSON.parse(host.dataset.config); }
    catch (error) { console.warn("Invalid Kaleidoscope configuration.", error); }
  }
  const startSeed = inGallery && query.has("seed") ? Number(query.get("seed")) : initialConfig?.seed;
  const seeded = Number.isInteger(startSeed) && startSeed >= 0 && startSeed <= 0xffffffff;
  let state = startSeed;
  // Mulberry32 keeps a repeatable stream local to this standalone renderer.
  function unitRandom() {
    if (!seeded) return Math.random();
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ state >>> 15, state | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  }

  const palettes = {
    original: "Original", paper: "Paper", spectrum: "Spectrum", estuary: "Estuary", canyon: "Canyon", twilight: "Twilight", alpine: "Alpine",
    aurora: "Aurora", magma: "Magma", lagoon: "Lagoon", rose: "Rose", custom: "Custom"
  };
  // Five stops per palette, from low to high.
  const ramps = {
    paper: [.10,.13,.18, .21,.20,.21, .54,.55,.58, .82,.84,.87, .96,.92,.89],
    spectrum: [.38,.19,.94, .05,.65,.99, .1,.84,.56, 1,.78,.1, .98,.19,.38],
    estuary: [.12,.33,.43, .27,.63,.65, .69,.82,.69, .96,.86,.65, .86,.46,.32],
    canyon: [.28,.16,.28, .61,.25,.27, .86,.46,.29, .98,.72,.45, 1,.92,.71],
    twilight: [.14,.15,.37, .27,.36,.64, .57,.53,.8, .89,.66,.8, 1,.86,.72],
    alpine: [.04,.19,.23, .12,.39,.33, .47,.65,.4, .79,.82,.63, .96,.99,1],
    aurora: [.11,.04,.29, .32,.14,.62, .1,.46,.74, .05,.83,.68, .81,1,.54],
    magma: [.09,.04,.15, .38,.06,.25, .8,.09,.14, 1,.47,.04, 1,.94,.39],
    lagoon: [.01,.12,.32, .02,.36,.62, .03,.69,.78, .45,.9,.8, 1,.94,.74],
    rose: [.22,.09,.29, .5,.17,.42, .81,.36,.53, .99,.66,.64, 1,.91,.78]
  };
  const originalPreview = [1,0,0, 1,1,0, 0,1,0, 0,1,1, 0,0,1, 1,0,1, 1,0,0];
  const ranges = {
    palette: { label: "Palette", options: palettes, ramps: { original: originalPreview, ...ramps }, value: "original" },
    low: { label: "Colour A", type: "color", value: "#597bad", when: { palette: ["custom"] } },
    high: { label: "Colour B", type: "color", value: "#ffac75", when: { palette: ["custom"] } },
    contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    speed: { label: "Speed", min: 5, max: 250, step: 5, value: [100, 100], unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    scale: { label: "Scale", min: 25, max: 350, step: 5, value: [100, 100], unit: "%" },
    hue: { label: "Hue", min: 0, max: 360, step: 1, value: [0, 0], unit: "\u00b0" },
    saturation: { label: "Saturation", min: 0, max: 200, step: 5, value: [100, 100], unit: "%" },
    brightness: { label: "Intensity", min: 10, max: 200, step: 5, value: 100, unit: "%" },
    blur: { label: "Blur", min: 0, max: 3, step: .25, value: 0, unit: "px" },
    folds: { label: "Folds", min: 1, max: 14, step: 1, value: 8 },
    layers: { label: "Layers", min: 1, max: 20, step: 1, value: 12 }
  };
  const rgb = hex => hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, {
    position: "fixed", inset: "0", width: "100%", height: "100%", zIndex: "-1", pointerEvents: "none"
  });
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false, alpha: false });
  let draw, frame, last, inspected = false;
  let time = seeded ? unitRandom() * 120 : 0, paused = inGallery; // Wait for the gallery’s first configuration before advancing.

  // Independent normalized paths keep edits and pauses on the same curve.
  function drift(key) {
    // Keep moving across the chosen range without hitting the same two stops.
    const target = previous => previous < .5 ? 1 - .22 * unitRandom() : .22 * unitRandom();
    const interval = () => key === "speed" ? 8 + 8 * unitRandom() : 25 + 35 * unitRandom();
    let from = unitRandom(), to = target(from), phase = 0;
    let duration = interval();
    return (dt = 0) => {
      const [lo, hi] = settings[key];
      if (lo === hi) return lo;
      phase += dt * settings.drift / (100 * duration);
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
  const speed = drift("speed"), scale = drift("scale");
  const hue = drift("hue"), saturation = drift("saturation");

  const fragment = `
    precision highp float;
    uniform vec2 r;
    uniform float t;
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
        float hue = atan(uv.y, uv.x)*0.159 + uv.x*3. + uv.y*2. - t*0.5;
        vec3 colour;
        if (tintA.w > .5) {
          float phase = .5 + .5 * cos(6.2831853 * (hue + pattern.w));
          colour = paletteAt(phase);
          colour = mix(vec3(dot(colour, vec3(.299,.587,.114))), colour, 2. * tone.x);
        } else {
          float shimmer = sin(hue * 12.) * 0.5 + 0.5;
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
    const clock = gl.getUniformLocation(program, "t");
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
        varyPattern = settings.drift && (settings.scale[0] !== settings.scale[1] || settings.hue[0] !== settings.hue[1]);
        varyTone = settings.drift && settings.saturation[0] !== settings.saturation[1];
      }
      if (update || varyPattern) {
        gl.uniform4f(pattern, scale(dt) / 100, settings.folds, settings.layers, hue(dt) / 360);
      }
      if (update || varyTone) {
        gl.uniform3f(tone, saturation(dt) / 200, settings.brightness / 100, Number(light));
      }
      gl.uniform1f(clock, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // Measure delivered frames after throttling. Ignore isolated stalls and allow
  // normal frame quantization on displays that don't divide evenly into our cap.
  let frameBudget = 0;
  let quality = 0, windowMs = 0, samples = 0, healthy = 0;
  function adjustResolution(ms) {
    windowMs += Math.min(ms, 150);
    samples++;
    if (windowMs < 2000) return false;
    const average = windowMs / samples;
    windowMs = samples = 0;
    healthy = average < 34 ? healthy + 1 : 0;
    if (average > 35 && quality < 2) quality++;
    else if (healthy >= 6 && quality > 0) quality--;
    else return false;
    healthy = 0;
    return true;
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    // Carry fractional refresh intervals across display ticks.
    const interval = 1000 / 60;
    const budget = now - last + frameBudget;
    if (budget < interval - .25) return;
    frameBudget = Math.max(0, Math.min(interval - .5, budget - interval));
    const dt = Math.min(100, now - last) / 1000;
    time += dt * speed(dt) / 200;
    const resizeFrame = adjustResolution(now - last);
    last = now;
    if (resizeFrame) return refresh();
    draw(dt);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    const light = host.dataset.theme === "light";
    canvas.style.filter = settings.blur ? "blur(" + settings.blur + "px)" : "none";
    if (!draw) {
      canvas.style.background = "repeating-conic-gradient(from " + (hue() + time * 20) +
        "deg, " + (light ? "#f6f1ff, #95c4ed, #d9bbfa, #f6f1ff" : "#151026, #38296e, #245780, #151026") + " " +
        360 / settings.folds + "deg)";
      return;
    }
    canvas.style.background = "";
    const scale = (1 - .15 * quality) * Math.min(devicePixelRatio, 1.5, Math.sqrt(4000000 / (innerWidth * innerHeight)));
    const w = Math.max(1, Math.floor(innerWidth * scale)), h = Math.max(1, Math.floor(innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    draw(0, light);
    if (settings.contrast && !paused && !reduced.matches) {
      frameBudget = windowMs = samples = healthy = 0;
      last = performance.now();
      frame = requestAnimationFrame(animate);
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
      const clamp = n => Math.max(range.min, Math.min(range.max, Math.round(n / step) * step));
      if (Array.isArray(range.value)) {
        const pair = Array.isArray(value) ? value : [value, value];
        if (pair.length === 2 && pair.every(Number.isFinite)) settings[key] = pair.map(clamp).sort((a, b) => a - b);
      } else if (Number.isFinite(value)) settings[key] = clamp(value);
    }
    if (typeof values.paused === "boolean") paused = values.paused;
    if (["light", "dark"].includes(values.theme)) host.dataset.theme = values.theme;
  }

  function describe() {
    const hidden = draw ? [] : ["scale", "speed", "drift", "layers", "saturation", "brightness", "palette", "low", "high", "contrast"];
    parent.postMessage({ type: "wallpaper:controls", ranges, hidden, motion: !!draw }, "*");
  }

  function start() {
    draw = null;
    if (gl && !gl.isContextLost()) {
      try { draw = renderer(); }
      catch (error) { console.warn("Kaleidoscope is using CSS.", error); }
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
  canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); start(); });
  canvas.addEventListener("webglcontextrestored", start);
  addEventListener("resize", refresh);
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  // Each renderer also runs standalone. A pinned embed needs no observers.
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
    for (const el of parents) observer.observe(el, { attributeFilter: ["data-theme", "data-bs-theme", "class", "style"] });
    dark.addEventListener("change", syncTheme);
  }
  followTheme();
  start();
})();
