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
  const host = document.querySelector(".shape-bokeh");
  if (!host) return;

  const query = new URLSearchParams(location.search);
  const inGallery = parent !== window && query.has("preview");
  let initialConfig;
  if (host.dataset.config) {
    try {
      initialConfig = JSON.parse(host.dataset.config);
    } catch (error) {
      console.warn("Invalid Shape Bokeh configuration.", error);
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

  const blades = {
    triangle: 3,
    diamond: 4,
    pentagon: 5,
    hexagon: 6,
    heptagon: 7,
    octagon: 8,
    nonagon: 9,
    decagon: 10,
  };
  const apertures = {
    circle: "Circle",
    oval: "Oval",
    triangle: "Triangle",
    square: "Square",
    diamond: "Diamond",
    pentagon: "Pentagon",
    hexagon: "Hexagon",
    heptagon: "Heptagon",
    octagon: "Octagon",
    nonagon: "Nonagon",
    decagon: "Decagon",
    heart: "Heart",
    star: "Star",
    flower: "Flower",
    cross: "Cross",
  };
  const contours = { circle: 0, square: 1, heart: 2, star: 3, oval: 4, flower: 5, cross: 6 };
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
  const ranges = {
    palette: { label: "Palette", options: palettes, ramps, value: "original" },
    low: { label: "Colour A", type: "color", value: "#597bad", when: { palette: ["custom"] } },
    high: { label: "Colour B", type: "color", value: "#ffac75", when: { palette: ["custom"] } },
    aperture: { label: "Aperture", options: apertures, value: "circle" },
    points: { label: "Points", min: 3, max: 12, step: 1, value: 5, when: { aperture: ["star"] } },
    radius: {
      label: "Corner radius",
      min: 0,
      max: 100,
      step: 1,
      value: 15,
      unit: "%",
      when: { aperture: ["square", "star", "cross", ...Object.keys(blades)] },
    },
    starburst: { label: "Starburst", min: 0, max: 100, step: 1, value: 0, unit: "%" },
    burstScale: { label: "Starburst scale", min: 0, max: 200, step: 5, value: [50, 120], unit: "%" },
    origin: {
      label: "Ray origin",
      type: "point",
      value: [0, 0],
      aliases: { centre: [0, 0], ne: [62, 62], nw: [-62, 62], se: [62, -62], sw: [-62, -62] },
    },
    speed: { label: "Speed", min: 5, max: 300, step: 5, value: [35, 100], unit: "%" },
    drift: { label: "Drift rate", min: 0, max: 500, step: 5, value: 100, unit: "%" },
    scale: { label: "Light scale", min: 0, max: 250, step: 5, value: [30, 140], unit: "%" },
    blur: { label: "Softness", min: 0, max: 100, step: 1, value: [10, 85], unit: "%" },
    count: { label: "Lights", min: 1, max: 48, step: 1, value: 32 },
    glow: { label: "Glow", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
    colour: {
      legacy: true,
      when: { palette: ["paper"] },
      label: "Legacy colour",
      min: 0,
      max: 400,
      step: 5,
      value: 100,
      unit: "%",
    },
    grain: { label: "Grain", min: 0, max: 200, step: 5, value: 70, unit: "%" },
  };
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255);
  ranges.palette.ramps = {
    original: [...rgb(ranges.low.value), ...rgb(ranges.high.value)],
    ...ramps,
  };
  const fields = Object.entries(ranges);
  const settings = Object.fromEntries(fields.map(([key, range]) => [key, range.value]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false, alpha: false });
  let draw,
    frame,
    inspected = false;
  let paused = inGallery; // Wait for the gallery’s first configuration before advancing.
  const lights = [];
  const lightData = new Float32Array(ranges.count.max * 4);
  const sample = ([lo, hi], t) => (lo + (hi - lo) * t) / 100;

  function shuffle() {
    lights.length = 0;
    for (let i = 0; i < ranges.count.max; i++) {
      lights.push({
        x: unitRandom() * 1.14 - 0.07,
        y: unitRandom() * 1.14 - 0.07,
        phase: unitRandom() * 6.28,
        angle: unitRandom() * 6.28,
        size: unitRandom() ** 1.6,
        focus: unitRandom(),
        pace: unitRandom(),
      });
      lights[i].focusPhase = lights[i].phase;
    }
  }

  function visibleLights() {
    return (
      settings.contrast > 0 &&
      settings.glow > 0 &&
      (settings.scale[1] > 0 || (settings.starburst > 0 && settings.burstScale[1] > 0))
    );
  }

  // The lens breathes slowly. Keep each light's position and depth stable
  // across bounds edits, theme changes and resolution adjustments.
  function position(dt) {
    for (let i = 0; i < settings.count; i++) {
      const l = lights[i];
      // A zero step refreshes bounds after configuration or a new scene.
      if (!dt) {
        l.speed = sample(settings.speed, l.pace);
        l.radius = 0.105 * sample(settings.scale, l.size);
      }
      const step = dt * l.speed * 0.12;
      l.phase += step;
      const k = 4 * i;
      lightData[k] = l.x + 0.11 * Math.sin(l.phase + l.angle);
      lightData[k + 1] = l.y + 0.13 * Math.cos(0.83 * l.phase + l.angle);
      if (dt && !settings.drift) continue;
      l.focusPhase += (step * settings.drift) / 100;
      const focus = 0.68 * l.focus + 0.16 * (1 + Math.sin(l.focusPhase * 0.73 + l.angle));
      lightData[k + 2] = l.radius * (0.82 + 0.36 * focus);
      lightData[k + 3] = sample(settings.blur, focus);
    }
  }

  const fragment = `
    precision highp float;
    uniform vec2 resolution;
    uniform vec4 lights[${ranges.count.max}];
    uniform int count;
    uniform sampler2D layer;
    uniform int stage; // 0 direct, 1 soft lights, 2 full-resolution finish
    uniform vec4 tintA, tintB;
    uniform vec3 stops[5];
    vec3 paletteAt(float t) {
      if (tintA.w < 1.5) return mix(tintA.rgb, tintB.rgb, t);
      vec3 c = mix(stops[0], stops[1], clamp(4.*t, 0., 1.));
      c = mix(c, stops[2], clamp(4.*t-1., 0., 1.));
      c = mix(c, stops[3], clamp(4.*t-2., 0., 1.));
      return mix(c, stops[4], clamp(4.*t-3., 0., 1.));
    }
    uniform vec4 style;
    uniform vec3 lens;
    uniform vec3 star;
    uniform vec4 burst;
    uniform vec2 rayMetrics; // minimum width and distance of the origin from centre
    float wash(vec2 p) { return exp(-3. * dot(p,p)); }

    // The same contour drives the face, rim and offset shadow.
    float contour(vec2 p) {
      if (lens.x == 0.) return length(p);
      if (lens.x == 1.) {
        vec2 d = abs(p) - (1. - lens.y);
        return 1. + length(max(d, 0.)) + min(max(d.x, d.y), 0.) - lens.y;
      }
      if (lens.x == 4.) return length(p * vec2(.8, 1.35));
      if (lens.x == 5.) {
        float angle = atan(p.x, p.y + .000001);
        return length(p) / (.86 + .18 * cos(6. * angle));
      }
      if (lens.x == 6.) {
        vec2 a = abs(p);
        float radius = .32 * lens.y;
        vec2 d = vec2(max(a.x,a.y), min(a.x,a.y)) - vec2(1.,.32) + radius;
        return 1. + length(max(d,0.)) + min(max(d.x,d.y),0.) - radius;
      }
      if (lens.x == 7.) {
        // Fold the aperture into one blade sector, then round its outer vertex.
        float a = mod(atan(p.x, p.y + .000001), 2. * star.x) - star.x;
        vec2 edge = length(p) * vec2(cos(a), abs(sin(a)));
        float inset = star.y * (1. - lens.y);
        edge -= vec2(inset, star.z * (1. - lens.y));
        return 1. + (edge.y > 0. ? length(edge) : edge.x) - star.y * lens.y;
      }
      if (lens.x == 3.) {
        // Fold into one half-point and measure distance to its sloping edge.
        float angle = abs(mod(atan(p.x, p.y + .000001) + star.x, 2. * star.x) - star.x);
        vec2 v = length(p) * vec2(cos(angle), sin(angle)) - vec2(1., 0.);
        vec2 edge = star.yz;
        vec2 nearest = v - edge * clamp(dot(v,edge) / dot(edge,edge), 0., 1.);
        float side = sign(v.x * edge.y - v.y * edge.x);
        return 1. + side * length(nearest) - lens.y * .38 * star.x;
      }
      // Half a heart mirrored about x. A circular lobe meets a 45-degree edge.
      vec2 h = vec2(abs(p.x) * .6, (p.y + 1.) * .55);
      if (h.x + h.y > 1.) return 1. + (length(h - vec2(.25,.75)) - .35355339) / .6;
      vec2 notch = h - vec2(0.,1.);
      vec2 edge = h - .5 * max(h.x + h.y, 0.);
      return 1. + sign(h.x - h.y) * sqrt(min(dot(edge,edge), dot(notch,notch))) / .6;
    }

    vec3 illuminate(vec2 uv, vec3 pearl) {
      vec2 aspect = resolution / sqrt(resolution.x * resolution.y);
      float day = style.x;
      vec3 bone = mix(vec3(53.,50.,53.), vec3(244.,235.,227.), day) / 255.;
      vec3 mist = mix(vec3(23.,31.,43.), vec3(209.,213.,221.), day) / 255.;
      vec3 col = mix(mist, pearl, .78 * wash(uv - vec2(.62,.42)));
      col = mix(col, bone, wash(uv - vec2(.12,.85)));
      col = mix(col, mist, .72 * wash(uv - vec2(.9,.2)));
      // Keep the paper palette at 100%. Higher values introduce individual light colours.
      float chroma = clamp((style.z - 1.) / 3., 0., 1.);
      for (int i = 0; i < ${ranges.count.max}; i++) {
        if (i >= count) break;
        vec4 lamp = lights[i];
        vec2 delta = (uv - lamp.xy) * aspect;
        float id = float(i);
        float raySize = lens.z > 0. ? mix(burst.x, burst.y, fract(id * .75487766 + .17)) : 0.;
        float d2 = dot(delta,delta);
        float reach = max(3. * lamp.z, 3. * raySize + rayMetrics.y * lamp.z);
        if (d2 >= reach * reach) continue;
        float power = (.38 + .62 * fract(id * .38197 + .35)) * style.y;
        float blur = .018 + 1.18 * lamp.w * lamp.w;
        vec3 pigment = vec3(1.);
        if (chroma > 0.) {
          vec3 hue = fract(id * .618034 + vec3(.04,.70667,.37333));
          pigment = clamp(abs(hue * 6. - 3.) - 1., 0., 1.);
        }
        if (tintA.w > .5) pigment = paletteAt(fract(id * .618034));
        if (d2 < 9. * lamp.z * lamp.z) {
          vec2 q = delta / lamp.z;
          float r2 = dot(q,q);
          float r = lens.x == 0. ? sqrt(r2) : contour(q);
          float disc = 1. - smoothstep(1. - blur, 1. + blur, r);
          float rim = 1. - smoothstep(0., .04 + blur, abs(r - .94));
          float halo = exp(-.72 * r2);
          // A slight misregistration between the warm face and cool shadow
          // gives the softer discs the same sense of depth as the cut sheets.
          float beam = (.47 * disc + .24 * halo) * power / (1. + 1.4 * blur);
          float shade = 1. - smoothstep(1. - blur, 1.25 + blur, contour(q - vec2(.08,-.13)));
          col -= max(0., shade - disc) * power * mix(.07,.13,day);
          vec3 face = pigment;
          if (tintA.w < .5) {
            vec3 tint = mix(mist, bone, fract(id * .618 + .12));
            face = mix(tint + mix(.205,.105,day), .07 + .9 * pigment, chroma);
          }
          col = mix(col, face, min(beam, .93));
          col += rim * power * (.08 + .045 * (q.y - q.x)) / (1. + 3. * blur);
        }
        if (raySize > 0.) {
          vec2 a = abs(delta - burst.zw * lamp.z) / raySize;
          float r2 = dot(a,a);
          if (r2 > 9.) continue;
          // Short rays narrow more slowly than they shrink. Keep a visible core
          // across screen densities and adaptive rendering resolutions.
          float width = (.035 + .08 * blur) * sqrt(max(1., .063 / raySize));
          width = min(.20, max(width, rayMetrics.x / raySize));
          vec2 distanceToRay = vec2(min(a.x,a.y), .7071 * abs(a.x - a.y)) / width;
          vec2 rays = 1. / (1. + distanceToRay * distanceToRay);
          float flare = rays.x + .55 * rays.y + exp(-24. * r2);
          col += mix(vec3(1.), .2 + pigment, min(1.,max(chroma,tintA.w))) * lens.z * power * .32 * flare * exp(-.48 * r2) / (1. + 2. * blur);
        }
      }
      float luma = dot(col, vec3(.299,.587,.114));
      return mix(vec3(luma), col, min(style.z, 1.8));
    }

    void main() {
      vec2 view = stage == 1 ? ceil(resolution * .5) : resolution;
      vec2 uv = gl_FragCoord.xy / view;
      vec3 pearl = mix(vec3(35.,39.,47.), vec3(239.,234.,231.), style.x) / 255.;
      vec3 col;
      if (stage == 2) col = texture2D(layer,uv).rgb;
      else col = illuminate(uv,pearl);
      if (stage == 1) {
        gl_FragColor = vec4(col,1.);
        return;
      }
      if (style.w > 0.) {
        vec3 seed = fract(gl_FragCoord.xyx * vec3(.1031,.103,.0973));
        seed += dot(seed, seed.yzx + 33.33);
        // Preserve the fine default texture, then increase contrast above 70%.
        float grain = style.w * (.035 + .045 * max(0., style.w - .7));
        col += (fract((seed.x + seed.y) * seed.z) - .5) * grain;
      }
      if (tintB.w != 1.) col = mix(pearl, col, tintB.w);
      gl_FragColor = vec4(col, 1.);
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
    const resolution = gl.getUniformLocation(program, "resolution");
    const stops = gl.getUniformLocation(program, "stops[0]");
    const tintA = gl.getUniformLocation(program, "tintA");
    const tintB = gl.getUniformLocation(program, "tintB");
    const style = gl.getUniformLocation(program, "style");
    const lens = gl.getUniformLocation(program, "lens");
    const rayMetrics = gl.getUniformLocation(program, "rayMetrics");
    const burst = gl.getUniformLocation(program, "burst");
    const star = gl.getUniformLocation(program, "star");
    const points = gl.getUniformLocation(program, "lights[0]");
    const count = gl.getUniformLocation(program, "count");

    function setPalette(day) {
      const original = settings.palette === "original";
      const colours =
        settings.palette === "spectrum" || settings.palette === "paper" ? null : ramps[settings.palette];
      if (colours) gl.uniform3fv(stops, colours);
      gl.uniform4f(
        tintA,
        ...rgb(original ? ranges.low.value : settings.low),
        colours ? 2 : Number(original || settings.palette === "custom")
      );
      gl.uniform4f(tintB, ...rgb(original ? ranges.high.value : settings.high), settings.contrast / 100);
      const colour =
        settings.palette === "spectrum" ? 4 : settings.palette === "paper" ? settings.colour / 100 : 1;
      gl.uniform4f(style, Number(day), settings.glow / 100, colour, settings.grain / 100);
    }

    function setLens() {
      gl.uniform3f(lens, contours[settings.aperture] ?? 7, settings.radius / 100, settings.starburst / 100);
      const [x, y] = settings.origin;
      gl.uniform2f(rayMetrics, 1.1 / Math.sqrt(innerWidth * innerHeight), Math.hypot(x, y) / 100);
      gl.uniform4f(
        burst,
        settings.burstScale[0] * 0.00105,
        settings.burstScale[1] * 0.00105,
        x / 100,
        y / 100
      );
      const sides = blades[settings.aperture];
      const angle = Math.PI / (sides || settings.points);
      if (sides) {
        const radius = Math.sqrt((2 * angle) / Math.sin(2 * angle));
        gl.uniform3f(star, angle, radius * Math.cos(angle), radius * Math.sin(angle));
      } else {
        gl.uniform3f(star, angle, 0.52 * Math.cos(angle) - 1, 0.52 * Math.sin(angle));
      }
    }

    const stage = gl.getUniformLocation(program, "stage");
    const texture = gl.createTexture();
    const buffer = gl.createFramebuffer();
    let lightWidth, lightHeight, complete;
    function softLights(width, height) {
      // Keep small or sharply defined lights and all starbursts at native resolution.
      if (
        !texture ||
        !buffer ||
        settings.aperture !== "circle" ||
        settings.starburst ||
        settings.count < 8 ||
        settings.blur[0] < 10 ||
        settings.scale[0] < 30 ||
        settings.contrast > 100 ||
        settings.glow > 100 ||
        // A resolution cut must never switch the lights back to the more expensive path.
        Math.min(innerWidth, innerHeight) * devicePixelRatio <= 360
      )
        return false;
      const w = Math.ceil(width / 2),
        h = Math.ceil(height / 2);
      if (lightWidth === w && lightHeight === h) return complete;
      lightWidth = w;
      lightHeight = h;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return complete;
    }

    let active, soft;
    return (dt, day) => {
      if (day !== undefined) {
        const { width, height } = canvas;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(resolution, width, height);
        setPalette(day);
        setLens();
        active = visibleLights();
        gl.uniform1i(count, active ? settings.count : 0);
        soft = active && softLights(width, height);
        if (!soft) gl.uniform1i(stage, 0);
      }
      if (active) {
        position(dt);
        gl.uniform4fv(points, lightData);
      }
      if (soft) {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.viewport(0, 0, lightWidth, lightHeight);
        gl.uniform1i(stage, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1i(stage, 2);
      }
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
    if (visibleLights() && !paused && !reduced.matches) {
      startAnimation(draw);
    }
  }

  function configure(values) {
    // Earlier exports omitted the palette when custom colours were the default.
    if (values.palette === undefined) {
      if (values.low || values.high) settings.palette = "custom";
      else if (Number.isFinite(values.colour)) settings.palette = "paper";
    }
    for (const [key, range] of fields) {
      const value = values[key];
      if (range.type === "point") {
        const pair = typeof value === "string" ? range.aliases[value] : value;
        if (Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite)) {
          const scale = Math.max(1, Math.hypot(...pair) / 100);
          settings[key] = pair.map((n) => n / scale);
        }
        continue;
      }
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
        console.warn("Shape Bokeh is using CSS.", error);
      }
    }
    refresh();
    if (inspected) describe();
  }

  if (inGallery) {
    window.addEventListener("message", ({ source, data }) => {
      if (source !== parent) return;
      if (data?.type === "wallpaper:sample") {
        const samples = { speed: [], scale: [], blur: [], burstScale: [] };
        for (let i = 0; i < settings.count; i++) {
          samples.speed.push(100 * sample(settings.speed, lights[i].pace));
          samples.scale.push(100 * sample(settings.scale, lights[i].size));
          samples.blur.push(100 * lightData[i * 4 + 3]);
          if (settings.starburst) {
            // Same per-light fraction as the shader's raySize.
            samples.burstScale.push(100 * sample(settings.burstScale, (i * 0.75487766 + 0.17) % 1));
          }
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
