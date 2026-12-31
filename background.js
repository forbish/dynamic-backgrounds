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
// Classic scripts keep exported pages usable directly from disk.
window.DynamicBackgrounds = (() => {
  const blur = { min: 0.25, max: 24, step: 0.25, defaultValue: "12" };
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255);

  function animation(refresh) {
    let frame,
      fps = 60,
      quality = 0;
    function start(render, boost = true) {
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
        if (!boost || fps < 60 || quality) return;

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

    return {
      start,
      stop: () => cancelAnimationFrame(frame),
      get quality() {
        return quality;
      },
      get fps() {
        return fps;
      },
    };
  }

  function create(host, refresh, light = "#efeae7", dark = "#23272f") {
    const query = new URLSearchParams(location.search);
    const inGallery = parent !== window && query.has("preview");
    let initialConfig;
    if (host.dataset.config) {
      try {
        initialConfig = JSON.parse(host.dataset.config);
      } catch (error) {
        console.warn("Invalid wallpaper configuration.", error);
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

    // Each renderer also runs standalone. A pinned theme needs no theme observer.
    function followTheme(refresh) {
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
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const clock = animation(refresh);
    function mount({ resize, onTheme = refresh } = {}) {
      if (!resize) addEventListener("resize", refresh);
      document.addEventListener("visibilitychange", refresh);
      reduced.addEventListener("change", refresh);
      const stopTheme = followTheme(onTheme);
      if (inGallery) return;
      // Watch only the mount path. Moving a connected host keeps its animation.
      const observer = new MutationObserver((changes) => {
        if (!changes.some((change) => change.removedNodes.length)) return;
        observer.disconnect();
        if (host.isConnected) return watchParents();
        clock.stop();
        if (resize) resize.disconnect();
        else removeEventListener("resize", refresh);
        document.removeEventListener("visibilitychange", refresh);
        reduced.removeEventListener("change", refresh);
        stopTheme?.();
      });
      function watchParents() {
        for (let node = host.parentNode; node; node = node.parentNode)
          observer.observe(node, { childList: true });
      }
      watchParents();
    }

    const fields = {
      contrast: { label: "Contrast", min: 0, max: 200, step: 5, value: 100, unit: "%" },
      backgroundLight: { label: "Light background", type: "color", background: true, value: light },
      backgroundDark: { label: "Dark background", type: "color", background: true, value: dark },
    };

    // The fourth channel preserves palette-derived paper when no override is set.
    function paint(gl, location, settings) {
      const key = host.dataset.theme === "light" ? "backgroundLight" : "backgroundDark";
      const colour = settings[key].toLowerCase();
      gl.uniform4f(location, ...rgb(colour), Number(colour !== fields[key].value));
    }

    return {
      fields,
      paint,
      mount,
      animation: clock,
      reduced,
      rgb,
      query,
      inGallery,
      initialConfig,
      seeded,
      unitRandom,
      get state() {
        return state;
      },
      set state(value) {
        state = value;
      },
    };
  }
  return { create, blur };
})();
