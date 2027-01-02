const { test } = require("node:test");
const assert = require("node:assert/strict");
const { open, url, renderers } = require("./fixture.cjs");

async function withClock(t) {
  const page = await open(t, { reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    let now = 0,
      next,
      frames = 0,
      passes = 0,
      screen = true;
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => {
      if (next) throw new Error("Duplicate animation loop");
      return (next = fn);
    };
    window.cancelAnimationFrame = (fn) => {
      if (fn === next) next = null;
    };
    // Count screen draws separately from offscreen passes without running thousands of shaders.
    const gl = WebGLRenderingContext.prototype;
    const bind = gl.bindFramebuffer;
    gl.bindFramebuffer = function (target, buffer) {
      screen = !buffer;
      bind.call(this, target, buffer);
    };
    gl.drawArrays = () => {
      if (screen) frames++;
      else passes++;
    };
    window.tick = (count, ms) => {
      frames = window.solves = 0;
      for (let i = 0; i < count; i++) {
        passes = 0;
        const callback = next;
        next = null;
        callback((now += ms));
        if (passes > 1) window.solves++;
      }
      return frames;
    };
    window.elapse = (ms) => {
      now += ms;
    };
    window.ready = () => !!next;
    window.offscreen = () => passes;
  });
  return page;
}

async function load(page, name) {
  await page.goto(url() + name + "/index.html");
  await page.waitForFunction(() => window.ready(), null, { polling: 25 });
}

test("standalone renderers throttle to 30 and 24 fps and recover one step at a time", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const rates = await page.evaluate(() => {
      const measure = () => tick(120, 1000 / 120);
      const values = [measure()];
      tick(1, 700); // One long task should not change the cap.
      values.push(measure());
      tick(90, 1000 / 30);
      values.push(measure());
      tick(150, 40);
      values.push(measure());
      tick(350, 20); // A few good seconds are not enough to promote.
      values.push(measure());
      tick(350, 20);
      values.push(measure());
      tick(900, 1000 / 60);
      values.push(tick(144, 1000 / 144));
      return values;
    });
    assert.deepEqual(rates, [60, 60, 30, 24, 24, 30, 60], name);
  }
});

test("fast screens earn each higher tier and follow a display change", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const result = await page.evaluate(() => {
      const second = (hz) => tick(hz, 1000 / hz);
      const initial = second(240);
      tick(300, 1000 / 240);
      const first = second(240);
      tick(300, 1000 / 240);
      const fast = second(240);
      const solves = window.solves;
      tick(360, 1000 / 144);
      const middle = second(144);
      tick(120, 1000 / 60);
      const normal = second(60);
      return { initial, first, fast, solves, middle, normal };
    });
    assert.deepEqual(
      result,
      {
        initial: 60,
        first: 120,
        fast: 240,
        solves: name === "shape-canvas" ? 20 : 0,
        middle: 120,
        normal: 60,
      },
      name
    );
  }
});

test("brief callback gaps keep the cap but sustained stalls require a fresh recovery", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const rates = await page.evaluate(() => {
      const measure = () => tick(240, 1000 / 240);
      tick(390, 1000 / 120);
      // Two bursts observed on the Mac, each shorter than 100 ms.
      for (const gap of [12.5, 20.8, 12.6, 4.2, 12.5, 12.5, 16.2]) tick(1, gap);
      const brief = measure();
      for (const gap of [12.4, 33.1, 67]) tick(1, gap);
      const sustained = measure();
      tick(5 * 120, 1000 / 120);
      const waiting = measure();
      tick(3 * 120, 1000 / 120);
      return [brief, sustained, waiting, measure()];
    });
    assert.deepEqual(rates, [120, 60, 60, 120], name);
  }
});

test("ordinary and intermediate refresh rates do not unlock the next tier", async (t) => {
  const page = await withClock(t);
  await load(page, "kaleidoscope");
  const rates = await page.evaluate(() =>
    [60, 90, 114, 120, 144, 165, 200, 240, 250, 165, 90].map((hz) => {
      tick(hz * 10, 1000 / hz);
      return tick(hz, 1000 / hz);
    })
  );
  assert.deepEqual(rates, [60, 60, 60, 120, 120, 120, 120, 240, 240, 120, 60]);
});

test("Kaleidoscope keeps motion and colour in phase as the frame rate changes", async (t) => {
  const page = await withClock(t);
  await load(page, "kaleidoscope");
  const [motion, colour] = await page.evaluate(() => {
    tick(15 * 240, 1000 / 240);
    const gl = document.querySelector("canvas").getContext("webgl");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    return Array.from(gl.getUniform(program, gl.getUniformLocation(program, "clock")));
  });
  assert.ok(Math.abs(motion - (7.5 - 2 * Math.PI)) < 0.003);
  assert.ok(Math.abs(colour - 0.75) < 0.002);
});

test("Viridian keeps distinct 240 Hz phases after a day of motion", async (t) => {
  const page = await withClock(t);
  await page.goto(url("/embed.html"));
  await page.setContent('<div class="viridian"></div>');
  await page.addScriptTag({ url: url("background.js") });
  await page.evaluate(() => {
    // Fast-forward the renderer without simulating a day's worth of browser callbacks.
    const create = DynamicBackgrounds.create;
    DynamicBackgrounds.create = (...args) => {
      const scene = create(...args);
      scene.animation.start = (draw) => (window.draw = draw);
      return scene;
    };
  });
  await page.addScriptTag({ url: url("viridian/viridian.js") });
  const { distinct, phases } = await page.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const clocks = gl.getUniformLocation(program, "clocks");
    const read = () => gl.getUniform(program, clocks);
    draw(86400);
    const frames = new Set();
    for (let i = 0; i < 240; i++) {
      draw(1 / 240);
      frames.add(read().join());
    }
    return { distinct: frames.size, phases: Array.from(read()) };
  });
  assert.equal(distinct, 240);
  const time = 86401 * 0.09;
  const turn = 2 * Math.PI;
  const drift = time / 2;
  const expected = [time % turn, drift % turn, (drift * 0.73) % turn, (time * 0.17) % 1];
  assert.deepEqual(phases, expected.map(Math.fround));
});

test("display density changes resize the canvas without changing the viewport", async (t) => {
  const page = await withClock(t);
  const session = await page.context().newCDPSession(page);
  for (const name of renderers) {
    await load(page, name);
    for (const deviceScaleFactor of [1.5, 2, 1]) {
      const max = ["shape-field", "shape-canvas"].includes(name) ? 2 : 1.5;
      await session.send("Emulation.setDeviceMetricsOverride", {
        width: 800,
        height: 600,
        deviceScaleFactor,
        mobile: false,
      });
      const width = await page.evaluate(() => {
        tick(90, 1000 / 60);
        return document.querySelector("canvas").width;
      });
      assert.equal(width, 800 * Math.min(deviceScaleFactor, max), name);
    }
  }
});

test("sustained overload reduces resolution in bounds before gradual recovery", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const widths = await page.evaluate(() => {
      function width(n, ms) {
        tick(n, ms);
        return document.querySelector("canvas").width;
      }
      return [
        width(1, 100),
        width(19, 100),
        width(60, 100),
        width(240, 50),
        width(600, 20),
        width(600, 20),
        width(180, 1000 / 30),
      ];
    });
    assert.deepEqual(widths, [800, 680, 560, 560, 680, 800, 800], name);
  }
});

test("Bokeh keeps the cheaper lighting pass when a narrow display loses resolution", async (t) => {
  const page = await withClock(t);
  await page.setViewportSize({ width: 400, height: 700 });
  await load(page, "shape-bokeh");
  const levels = await page.evaluate(() => {
    function measure(count) {
      tick(count, 100);
      return [document.querySelector("canvas").width, window.offscreen()];
    }
    return [measure(1), measure(19), measure(20)];
  });
  assert.deepEqual(levels, [
    [400, 1],
    [340, 1],
    [280, 1],
  ]);
});

test("Shape Canvas solves less often at each lower cap while drawing every frame", async (t) => {
  const page = await withClock(t);
  await load(page, "shape-canvas");
  const rates = await page.evaluate(() => {
    const measure = () => [tick(120, 1000 / 120), window.solves];
    const normal = measure();
    tick(120, 1000 / 30);
    const medium = measure();
    tick(150, 40);
    return [normal, medium, measure()];
  });
  assert.deepEqual(rates, [
    [60, 20],
    [30, 15],
    [24, 12],
  ]);
});

test("standalone animations survive a move and stop when their container is removed", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    await page.evaluate((name) => {
      const container = document.createElement("div");
      document.body.append(container);
      container.append(document.querySelector("." + name));
    }, name);
    assert.equal(await page.evaluate(() => tick(60, 1000 / 60)), 60, name);
    await page.evaluate((name) => document.querySelector("." + name).parentNode.remove(), name);
    const stopped = await page.evaluate(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      dispatchEvent(new Event("resize"));
      return !ready();
    });
    assert.ok(stopped, name);
  }
});

test("hidden tabs and reduced motion stop standalone loops and resume without catching up", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const hidden = await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      const stopped = !window.ready();
      window.elapse(60000);
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
      return [stopped, tick(1, 0), tick(120, 1000 / 120)];
    });
    assert.deepEqual(hidden, [true, 0, 60], name);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => !window.ready(), null, { polling: 25 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForFunction(() => window.ready(), null, { polling: 25 });
    assert.equal(await page.evaluate(() => tick(120, 1000 / 120)), 60, name);
  }
});
