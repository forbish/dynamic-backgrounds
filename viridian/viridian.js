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
  const host = document.querySelector(".viridian");
  if (!host) return;

  const scene = DynamicBackgrounds.create(host, refresh, "#f5fff9", "#000000");
  const { inGallery, initialConfig, unitRandom, animation, reduced, rgb } = scene;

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
    original: [0, 0.06, 0.02, 0, 0.26, 0.02, 0.02, 0.51, 0, 0.42, 0.79, 0, 0.81, 1, 0.12],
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
    ...scene.fields,
    palette: { label: "Palette", options: palettes, ramps, value: "original" },
    low: { label: "Ink", type: "color", value: "#000f05", when: custom },
    high: { label: "Light", type: "color", value: "#cfff1f", when: custom },
    speed: { label: "Speed", min: 0, max: 300, step: 5, value: 75, unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    scale: { label: "Scale", min: 40, max: 300, step: 5, value: 100, unit: "%" },
    twist: { label: "Swirl", min: 0, max: 160, step: 5, value: 100, unit: "%" },
    lines: { label: "Filaments", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    glow: { label: "Glow", min: 0, max: 200, step: 5, value: 100, unit: "%" },
  };
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  function ramp() {
    if (settings.palette !== "custom") return ramps[settings.palette];
    const a = rgb(settings.low),
      b = rgb(settings.high);
    return [0, 0.25, 0.5, 0.75, 1].flatMap((t) => a.map((v, i) => v + (b[i] - v) * t));
  }

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false, alpha: false });
  let draw,
    inspected = false;
  let paused = inGallery; // Wait for the gallery’s first configuration before advancing.
  const turn = 2 * Math.PI;
  let seed, time, driftTime;
  function shuffle() {
    seed = [unitRandom() * turn, unitRandom() * turn];
    time = driftTime = 0;
  }

  const fragment = `
    precision highp float;
    uniform vec2 resolution, seed, flow;
    uniform vec4 backdrop, ink, clocks;
    uniform vec3 stops[5];

    vec3 palette(float h) {
      vec3 color = mix(stops[0], stops[1], clamp(h*4., 0., 1.));
      color = mix(color, stops[2], clamp(h*4.-1., 0., 1.));
      color = mix(color, stops[3], clamp(h*4.-2., 0., 1.));
      return mix(color, stops[4], clamp(h*4.-3., 0., 1.));
    }

    vec2 swirl(vec2 p, vec2 center, float strength) {
      vec2 d = p-center;
      float a = strength * exp(-dot(d,d)*.78);
      float c = cos(a), s = sin(a);
      return center + mat2(c,s,-s,c)*d;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 p = (uv-.5) * resolution / sqrt(resolution.x*resolution.y) * 5. / flow.x;
      float t = clocks.x, drift = clocks.y;
      vec2 shift = .35*sin(seed+drift);
      p = swirl(p, vec2(-1.72,-.35)+shift, flow.y*(2.3+.5*sin(drift)));
      p = swirl(p, vec2(1.83,-.64)-shift, -flow.y*(1.9+.6*cos(drift)));
      // Successive shears stretch a sheet of ink without tearing it.
      vec2 phase = seed;
      float freq = 5.7;
      for (int i = 0; i < 5; i++) {
        p.x += flow.y * .81 * sin(p.y*freq + phase.x + drift) / freq;
        p.y += flow.y * .73 * sin(p.x*freq + phase.y - clocks.z) / freq;
        p = mat2(.8,.6,-.6,.8) * p;
        phase = phase.yx + vec2(1.7, 2.8);
        freq *= .64;
      }

      float field = p.x + .48*sin(p.y*1.8+t) + .17*sin(p.x*3.1-p.y*2.6-t);
      float band = field * 4.65 + .19*sin(field*11.+t) + clocks.w;
      float width = PIXEL_WIDTH;
      float edge = abs(fract(band+.5)-.5);
      float flare = .5+.5*sin(p.y*3.5 + field*4. + t);
      float line = .012 + .014*flare;
      float aa = line + width*1.08;
      float thread = (1.-smoothstep(0., aa, edge)) * min(1., 2.65*line/aa);
      // Fade bands that compress below a pixel at the centre of an eddy.
      float detail = 1.-smoothstep(.21,.62,width);
      float gloss = .5+.5*cos(band*6.2831853 - .7)*detail;
      float shade = .5+.5*sin(field*5.3-p.y*.8+t);
      vec2 offset = (uv-vec2(.55,-.08))*vec2(2.37,1.69);
      float light = exp(-dot(offset,offset)) * ink.z;
      float body = light*(.61+.15*shade) + .078*gloss + .04*shade;
      float shine = ink.y * (thread*detail*(.21+.52*flare*flare) + .049*gloss*gloss);
      shine *= .46 + .54*smoothstep(0.,.72, light+.17*shade);
      float h = clamp(body+shine,0.,1.);
      vec3 color = palette(h);
      float coverage = smoothstep(0.,.36,h);
      vec3 night = mix(backdrop.rgb, color, coverage);
      vec3 day = mix(backdrop.rgb, color*.67+.3, .77*smoothstep(0.,.85,h));
      vec3 base = mix(night,day,ink.x);
      gl_FragColor = vec4(mix(backdrop.rgb,base,ink.w),1.);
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
    const derivatives = gl.getExtension("OES_standard_derivatives");
    const header = derivatives ? "#extension GL_OES_standard_derivatives : enable\n" : "";
    attach(
      gl.FRAGMENT_SHADER,
      header + fragment.replace("PIXEL_WIDTH", derivatives ? "fwidth(band)" : ".06")
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const backdrop = gl.getUniformLocation(program, "backdrop");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const resolution = gl.getUniformLocation(program, "resolution");
    const flow = gl.getUniformLocation(program, "flow");
    const stops = gl.getUniformLocation(program, "stops[0]");
    const ink = gl.getUniformLocation(program, "ink");
    const origin = gl.getUniformLocation(program, "seed");
    const clocks = gl.getUniformLocation(program, "clocks");
    return (dt, day) => {
      if (day !== undefined) {
        const { width, height } = canvas;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(resolution, width, height);
        gl.uniform2fv(origin, seed);
        gl.uniform2f(flow, settings.scale / 100, settings.twist / 100);
        gl.uniform3fv(stops, ramp());
        scene.paint(gl, backdrop, settings);
        gl.uniform4f(ink, Number(day), settings.lines / 100, settings.glow / 100, settings.contrast / 100);
      }
      const step = dt * settings.speed * 0.0012;
      time += step;
      driftTime += (step * settings.drift) / 200;
      // Wrap each phase after scaling, before WebGL rounds it to a float.
      gl.uniform4f(clocks, time % turn, driftTime % turn, (driftTime * 0.73) % turn, (time * 0.17) % 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function refresh() {
    animation.stop();
    if (document.hidden) return;
    const light = host.dataset.theme === "light";
    canvas.hidden = !draw;
    if (!draw) return;
    const scale =
      (1 - 0.15 * animation.quality) *
      Math.min(devicePixelRatio, 1.5, Math.sqrt(4000000 / (innerWidth * innerHeight)));
    const w = Math.max(1, Math.floor(innerWidth * scale)),
      h = Math.max(1, Math.floor(innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    draw(0, light);
    if (!paused && settings.speed && settings.contrast && !reduced.matches) {
      animation.start(draw);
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
        console.warn("Viridian is using CSS.", error);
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
  scene.mount();
  start();
})();
