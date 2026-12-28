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

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, alpha: false });
  if (!gl) return;
  let draw,
    frame,
    last,
    time = 0;
  const fragment = `
    precision highp float;
    uniform vec2 resolution;
    uniform float time, day;

    // Two independently moving edges pinch and exchange places at each twist.
    vec3 silk(vec3 under, vec2 p, float centre, float span, vec3 a, vec3 b, float phase) {
      float y = p.y - centre;
      float width = abs(span);
      float d = abs(y) - width;
      float pixel = 1.2 / resolution.y;
      float v = clamp(.5 + .5 * y * sign(span) / max(width, pixel), 0., 1.);
      float sweep = .5 + .5 * sin(3.8 * p.x + phase);
      vec3 tint = mix(a, b, smoothstep(0., 1., .62 * sweep + .38 * v));
      float light = .26 * v + .24 * smoothstep(0., .16, width);
      vec3 face = tint * (.52 + light) + .14 * pow(v, 5.);
      face = mix(face, tint * (.84 + .16 * v) + .08 * v, day);
      face += (.08 + .17 * sweep) * exp(-abs(d) * 180.);
      under *= 1. - (.3 - .15 * day) * exp(-max(d, 0.) * 19.);
      return mix(under, face, (.91 - .12 * day) * (1. - smoothstep(-pixel, pixel, d)));
    }

    void main() {
      vec2 p = gl_FragCoord.xy / resolution;
      float x = p.x;
      float t = time;
      float glow = exp(-2.8 * distance(p, vec2(.24 + .16 * sin(t), .64)));
      vec3 sky = mix(vec3(.065,.055,.17), vec3(.37,.21,.48), glow);
      vec3 color = mix(sky, mix(vec3(.92,.92,1.), vec3(1.,.88,.77), glow), day);
      vec3 rose = vec3(1.,.42,.65);
      vec3 amber = vec3(1.,.78,.49);
      vec3 violet = vec3(.57,.39,.97);
      vec3 indigo = vec3(.21,.17,.55);
      vec3 ice = vec3(.41,.92,.96);
      float u = 5.1*x;
      float rise = .32*(x-.5);
      color = silk(color,p,.61+rise+.11*sin(u+.76*t),.17*cos(3.1*x-.51*t-.25),amber,rose,1.+t);
      color = silk(color,p,.52+rise+.14*cos(u+.48*t+.1),.2*sin(3.6*x+.58*t+.4),rose,violet,2.-t);
      color = silk(color,p,.42+rise-.14*sin(u-.56*t-.3),.18*cos(3.8*x+.34*t-.9),violet,indigo,.4*t);
      color = silk(color,p,.35+rise-.105*sin(u+.41*t+.1),.14*sin(4.2*x-.33*t+.08),ice,violet,3.+.5*t);
      color = silk(color,p,.08+rise-.13*sin(u-.35*t+.2),.22*cos(2.5*x-.21*t+.3),indigo,ice,4.-.7*t);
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
    const resolution = gl.getUniformLocation(program, "resolution");
    const clock = gl.getUniformLocation(program, "time");
    const theme = gl.getUniformLocation(program, "day");
    return (dt, day) => {
      if (day !== undefined) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(resolution, canvas.width, canvas.height);
        gl.uniform1f(theme, Number(day));
      }
      time += dt * 0.23;
      gl.uniform1f(clock, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // Measure delivered frames after throttling. Ignore isolated stalls and allow
  // normal frame quantization on displays that don't divide evenly into our cap.
  let frameBudget = 0;
  let quality = 0,
    windowMs = 0,
    samples = 0,
    healthy = 0;
  function adjustResolution(ms) {
    windowMs += Math.min(ms, 150);
    samples++;
    if (windowMs < 2000) return false;
    const average = windowMs / samples;
    windowMs = samples = 0;
    healthy = average < 53 ? healthy + 1 : 0;
    if (average > 68 && quality < 2) quality++;
    else if (healthy >= 6 && quality > 0) quality--;
    else return false;
    healthy = 0;
    return true;
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    // Carry fractional refresh intervals so 30 Hz can deliver 24 fps.
    const interval = 1000 / 24;
    const budget = now - last + frameBudget;
    if (budget < interval - 0.25) return;
    frameBudget = Math.max(0, Math.min(interval - 0.5, budget - interval));
    const dt = Math.min(100, now - last) / 1000;
    const resizeFrame = adjustResolution(now - last);
    last = now;
    if (resizeFrame) return refresh();
    draw(dt);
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
    if (!reduced.matches) {
      frameBudget = windowMs = samples = healthy = 0;
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  function start() {
    draw = null;
    if (!gl.isContextLost()) {
      try {
        draw = renderer();
      } catch (error) {
        console.warn("Gradient Ribbons is using CSS.", error);
      }
    }
    refresh();
  }

  host.append(canvas);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    start();
  });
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
    const observer = new MutationObserver(syncTheme);
    for (const el of parents)
      observer.observe(el, { attributeFilter: ["data-theme", "data-bs-theme", "class", "style"] });
    dark.addEventListener("change", syncTheme);
  }
  followTheme();
  start();
})();
