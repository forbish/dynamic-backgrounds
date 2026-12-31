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
  const host = document.querySelector(".canyon-flow");
  if (!host) return;

  const query = new URLSearchParams(location.search);
  const inGallery = parent !== window && query.has("preview");
  let initialConfig;
  if (host.dataset.config) {
    try {
      initialConfig = JSON.parse(host.dataset.config);
    } catch (error) {
      console.warn("Invalid Canyon Flow configuration.", error);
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
    original: [0.11, 0.15, 0.2, 0.28, 0.35, 0.43, 0.56, 0.6, 0.65, 0.82, 0.8, 0.77, 0.97, 0.94, 0.9],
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
    palette: { label: "Palette", options: palettes, ramps, value: "estuary" },
    low: { label: "Valleys", type: "color", value: "#153269", when: custom },
    high: { label: "Peaks", type: "color", value: "#ffbd69", when: custom },
    contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    colour: { legacy: true, label: "Legacy colour", min: 0, max: 400, step: 5, value: 100, unit: "%" },
    speed: { label: "Speed", min: 0, max: 300, step: 5, value: 75, unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    scale: { label: "Scale", min: 40, max: 300, step: 5, value: 100, unit: "%" },
    layers: { label: "Layers", min: 3, max: 32, step: 1, value: 14 },
    erosion: { label: "Erosion", min: 0, max: 200, step: 5, value: 85, unit: "%" },
    lines: { label: "Contour lines", min: 0, max: 200, step: 5, value: 80, unit: "%" },
    relief: { label: "Relief", min: 0, max: 200, step: 5, value: 70, unit: "%" },
  };
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  function ramp() {
    if (settings.palette !== "custom") return ramps[settings.palette];
    const rgb = (hex) =>
      hex
        .slice(1)
        .match(/../g)
        .map((pair) => parseInt(pair, 16) / 255);
    const a = rgb(settings.low),
      b = rgb(settings.high);
    return [0, 0.25, 0.5, 0.75, 1].flatMap((t) => a.map((v, i) => v + (b[i] - v) * t));
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false, alpha: false });
  let draw,
    frame,
    inspected = false;
  let paused = inGallery; // Wait for the gallery’s first configuration before advancing.
  let seed, time, driftTime;
  function shuffle() {
    seed = [unitRandom() * 80, unitRandom() * 80];
    time = driftTime = 0;
  }

  const fragment = `
    precision highp float;
    uniform vec2 resolution, seed;
    uniform vec4 terrain;
    uniform vec4 ink;
    uniform vec3 stops[5];
    uniform vec2 clocks;

    float hash(vec2 p) {
      vec3 v = fract(p.xyx * vec3(.1031,.103,.0973));
      v += dot(v, v.yzx + 33.33);
      return fract((v.x + v.y) * v.z);
    }

    vec4 corners(vec2 p) {
      return vec4(hash(p), hash(p+vec2(1,0)), hash(p+vec2(0,1)), hash(p+1.));
    }

    #ifdef LATTICE
    uniform highp sampler2D lattice;
    uniform bool setup;
    uniform vec2 cells[9];

    // One 128px tile per octave. Zoomed-out views can extend beyond a tile.
    vec4 sampleCorners(vec2 p, vec2 center, float tile) {
      vec2 local = p - center + 64.5;
      if (any(greaterThan(abs(local-64.),vec2(64.)))) return corners(p);
      vec2 origin = vec2(mod(tile,3.),floor(tile/3.));
      return texture2D(lattice, (origin * 128. + local) / 384.);
    }
    #define NOISE(p, n) noise(p, cells[n], float(n))
    #else
    #define NOISE(p, n) noise(p, vec2(0.), 0.)
    #endif

    float noise(vec2 p, vec2 center, float tile) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*f*(f*(f*6.-15.)+10.);
      #ifdef LATTICE
      vec4 h = sampleCorners(i, center, tile);
      #else
      vec4 h = corners(i);
      #endif
      return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y) - .5;
    }

    vec3 palette(float h) {
      vec3 color = mix(stops[0],stops[1],clamp(h*4.,0.,1.));
      color = mix(color,stops[2],clamp(h*4.-1.,0.,1.));
      color = mix(color,stops[3],clamp(h*4.-2.,0.,1.));
      color = mix(color,stops[4],clamp(h*4.-3.,0.,1.));
      return mix(color * (.22 + .42*h) + vec3(.008,.018,.048), .84*color+.16, ink.y);
    }

    void main() {
      #ifdef LATTICE
      if (setup) {
        vec2 at = gl_FragCoord.xy;
        float tile = dot(floor(at / 128.),vec2(1.,3.));
        vec2 cell = cells[0];
        for (int i = 1; i < 9; i++) if (float(i) == tile) cell = cells[i];
        gl_FragColor = corners(cell + floor(mod(at,128.)) - 64.);
        return;
      }
      #endif
      vec2 p = (gl_FragCoord.xy - .5*resolution) * (3.6 / sqrt(resolution.x*resolution.y)) / terrain.x + seed;
      float time = clocks.x, driftTime = clocks.y;
      mat2 turn = mat2(.8,.6,-.6,.8);
      if (terrain.z > 0.) {
        // Two currents bend the height field. Opposing octave drift splits and joins islands.
        vec2 flow = vec2(NOISE(p*.79 + vec2(driftTime,.37*driftTime), 0),
                         NOISE(turn*p*.83 + vec2(-.43*driftTime,driftTime) + 5.4, 1));
        p += terrain.z * (.85*flow + .16*vec2(NOISE(p*2.3+flow+driftTime, 2),NOISE(p*2.1-flow-driftTime, 3)));
      }
      float h = NOISE(p + vec2(-.46*time,.31*time), 4);
      p = 2.06*turn*p;
      h += .48*NOISE(p + .63*time, 5);
      p = 2.09*turn*p;
      h += .235*NOISE(p - .51*time, 6);
      if (terrain.z > 0.) h += terrain.z * (.105*NOISE(turn*p*2.08+time, 7) + .042*NOISE(p*4.31-time, 8));
      float level = clamp(.5 + h*.83,.001,.999)*terrain.y;
      float band = floor(level);
      float f = fract(level);
      float width = clamp(PIXEL_WIDTH,.003,.46);
      vec3 color = palette(band/(terrain.y-1.));
      float border = min(f,1.-f);
      if (border < width) {
        float adjacent = clamp(band + sign(f-.5),0.,terrain.y-1.);
        color = mix(color,palette(adjacent/(terrain.y-1.)),.5*(1.-smoothstep(0.,width,border)));
      }
      if (ink.x != 1.) {
        float grey = dot(color, vec3(.299,.587,.114));
        color = mix(vec3(grey), color, ink.x);
      }
      if (ink.z > 0.) color += ink.z * (.046*exp(-10.*f) - .11*exp(-6.*(1.-f)));
      if (terrain.w > 0.) {
        float edge = 1.-smoothstep(.1*width,1.25*width,border);
        color += edge * terrain.w * mix(.14,-.16,ink.y);
      }
      color += (hash(gl_FragCoord.xy)-.5)*.022;
      if (ink.w != 1.) color = mix(palette(.5), color, ink.w);
      gl_FragColor = vec4(color,1.);
    }
  `;

  function createLattice() {
    // Keep the analytic shader on devices without room for nine extra tile centers.
    if (
      gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < 21 ||
      !gl.getExtension("OES_texture_float") ||
      !gl.getExtension("WEBGL_color_buffer_float")
    )
      return;
    const texture = gl.createTexture();
    const buffer = gl.createFramebuffer();
    if (texture && buffer) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 384, 384, 0, gl.RGBA, gl.FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (ready) return { texture, buffer };
    }
    gl.deleteFramebuffer(buffer);
    gl.deleteTexture(texture);
  }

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
    const lattice = createLattice();
    const derivatives = gl.getExtension("OES_standard_derivatives");
    const header = derivatives ? "#extension GL_OES_standard_derivatives : enable\n" : "";
    attach(
      gl.FRAGMENT_SHADER,
      header +
        (lattice ? "#define LATTICE\n" : "") +
        fragment.replace("PIXEL_WIDTH", derivatives ? "fwidth(level)" : ".05")
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const resolution = gl.getUniformLocation(program, "resolution");
    const terrain = gl.getUniformLocation(program, "terrain");
    const stops = gl.getUniformLocation(program, "stops[0]");
    const ink = gl.getUniformLocation(program, "ink");
    const origin = gl.getUniformLocation(program, "seed");
    const clocks = gl.getUniformLocation(program, "clocks");
    const cells = gl.getUniformLocation(program, "cells[0]");
    const setup = gl.getUniformLocation(program, "setup");
    let cachedSeed, cachedTime, cachedDrift;
    function fillLattice() {
      // Approximate the centre of each octave. Only the integer hash values are cached.
      const [x, y] = seed;
      const u = 0.8 * x - 0.6 * y,
        v = 0.6 * x + 0.8 * y;
      const a = (u * 0.8 - v * 0.6) * 2.06 * 2.09,
        b = (u * 0.6 + v * 0.8) * 2.06 * 2.09;
      const d = driftTime,
        t = time;
      const centers = [
        x * 0.79 + d,
        y * 0.79 + 0.37 * d,
        0.83 * u - 0.43 * d + 5.4,
        0.83 * v + d + 5.4,
        x * 2.3 + d,
        y * 2.3 + d,
        x * 2.1 - d,
        y * 2.1 - d,
        x - 0.46 * t,
        y + 0.31 * t,
        u * 2.06 + 0.63 * t,
        v * 2.06 + 0.63 * t,
        a - 0.51 * t,
        b - 0.51 * t,
        (a * 0.8 - b * 0.6) * 2.08 + t,
        (a * 0.6 + b * 0.8) * 2.08 + t,
        a * 4.31 - t,
        b * 4.31 - t,
      ];
      gl.uniform2fv(cells, centers.map(Math.floor));
      gl.uniform1i(setup, 1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, lattice.buffer);
      gl.viewport(0, 0, 384, 384);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, lattice.texture);
      gl.uniform1i(setup, 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      cachedSeed = seed;
      cachedTime = time;
      cachedDrift = driftTime;
    }

    return (dt, day) => {
      if (day !== undefined) {
        const { width, height } = canvas;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(resolution, width, height);
        gl.uniform2fv(origin, seed);
        gl.uniform4f(
          terrain,
          settings.scale / 100,
          settings.layers,
          settings.erosion / 100,
          settings.lines / 100
        );
        gl.uniform3fv(stops, ramp());
        gl.uniform4f(ink, settings.colour / 100, Number(day), settings.relief / 100, settings.contrast / 100);
      }
      const step = dt * settings.speed * 0.00048;
      time += step;
      driftTime += (step * settings.drift) / 100;
      if (lattice && (seed !== cachedSeed || time - cachedTime > 4 || driftTime - cachedDrift > 4))
        fillLattice();
      gl.uniform2f(clocks, time, driftTime);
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
    if (!paused && settings.speed && settings.contrast && !reduced.matches) {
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
      const clamp = (n) => Math.max(range.min, Math.min(range.max, Math.round(n)));
      if (Number.isFinite(value)) settings[key] = clamp(value);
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
        console.warn("Canyon Flow is using CSS.", error);
      }
    }
    refresh();
    if (inspected) describe();
  }

  if (inGallery) {
    window.addEventListener("message", ({ source, data }) => {
      if (source !== parent) return;
      if (data?.type === "wallpaper:inspect") {
        inspected = true;
        describe();
        return;
      }
      if (data?.type === "wallpaper:configure" && data.values) configure(data.values);
      else if (data?.type === "wallpaper:shuffle") shuffle();
      else return;
      refresh();
    });
  }

  if (initialConfig) configure(initialConfig);
  shuffle();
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
