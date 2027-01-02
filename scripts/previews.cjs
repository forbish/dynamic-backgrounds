// Capture both themes from the same seeded scene, with no gallery controls.
const { chromium } = require("playwright-core");
const { mkdir } = require("node:fs/promises");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

async function capture() {
  const root = resolve(__dirname, "..");
  const out = resolve(root, "assets");
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 600 },
      reducedMotion: "reduce",
    });
    const seeds = {
      "shape-canvas": 78,
      "shape-field": 15,
      "shape-bokeh": 42,
      "canyon-flow": 73,
      "gradient-ribbons": 1,
      viridian: 15,
      kaleidoscope: 1,
    };
    await page.addInitScript((seeds) => {
      let state = seeds[location.pathname.split("/").at(-2)];
      Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    }, seeds);
    const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(seeds);
    for (const name of names) {
      if (!Object.hasOwn(seeds, name)) throw new Error("Unknown wallpaper: " + name);
      const pattern = name === "kaleidoscope";
      const url = pathToFileURL(resolve(root, name, "index.html")).href + (pattern ? "?preview" : "");
      await page.goto(url);
      await page.setContent(`<style>
        iframe { position:fixed; inset:0; width:100%; height:100%; border:0; color-scheme:light }
        iframe:last-child { color-scheme:dark; mask-image:linear-gradient(120deg, transparent 48%, black 52%) }
      </style><iframe src="${url}"></iframe><iframe src="${url}"></iframe>`);
      const frames = page.mainFrame().childFrames();
      if (frames.length !== 2) throw new Error("Expected two wallpaper frames");
      if (pattern) {
        // Use the renderer's Reload path to freeze the rosette at phase 3.89.
        for (const frame of frames)
          await frame.evaluate(() => {
            Math.random = () => 3.89 / 120;
          });
        await page.evaluate(() => {
          for (let i = 0; i < 2; i++) {
            frames[i].postMessage({ type: "wallpaper:shuffle" }, "*");
            frames[i].postMessage(
              {
                type: "wallpaper:configure",
                values: {
                  theme: i ? "dark" : "light",
                  scale: 190,
                  layers: 20,
                  brightness: 180,
                  saturation: 145,
                },
              },
              "*"
            );
          }
        });
      }
      for (const [i, frame] of frames.entries()) {
        const mode = i ? "dark" : "light";
        if (!pattern)
          await frame.evaluate((theme) => {
            document.documentElement.dataset.theme = theme;
          }, mode);
        await frame.waitForFunction((theme) => {
          const gl = document.querySelector("canvas")?.getContext("webgl");
          return (
            gl && gl.getParameter(gl.CURRENT_PROGRAM) && document.querySelector("div").dataset.theme === theme
          );
        }, mode);
      }
      await page.screenshot({ path: resolve(out, name + ".jpg"), quality: 94 });
    }
  } finally {
    await browser.close();
  }
}

capture().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
