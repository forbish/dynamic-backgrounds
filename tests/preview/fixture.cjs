const { before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { createServer } = require("node:http");
const { readFile, writeFile, mkdtempDisposable } = require("node:fs/promises");
const { execFileSync } = require("node:child_process");
const { tmpdir } = require("node:os");
const { resolve } = require("node:path");

let browser, server, site, temp, preset;
const prefix = "/dynamic-backgrounds/";

before(async () => {
  temp = await mkdtempDisposable(resolve(tmpdir(), "wallpaper-test-"));
  const root = resolve(temp.path, "site");
  const catalog = resolve(temp.path, "catalog");
  await writeFile(catalog, "");
  preset = (await readFile("preview.css", "utf8"))
    .split("@layer glasskit-preset {\n")[1]
    .split("}\n\n/* Dynamic Backgrounds gallery */")[0];
  execFileSync(process.platform === "win32" ? "python" : "python3", [
    "-B",
    "scripts/package.py",
    "site",
    root,
    "--published",
    catalog,
  ]);
  browser = await chromium.launch({ channel: "chrome" });
  // Test with a project prefix, as on Pages. No repository-root URLs.
  server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    if (pathname === "/embed.html" || pathname === prefix + "embed.html") {
      response.writeHead(200, { "Content-Type": "text/html" });
      return response.end("<!doctype html><html><body></body></html>");
    }
    const path = pathname.slice(prefix.length) || "index.html";
    const mime = { html: "text/html", js: "text/javascript", css: "text/css", png: "image/png" };
    if (pathname.startsWith(prefix) && /^(?:[a-z-]+\/)?[a-z-]+\.(html|css|js|png)$/.test(path)) {
      const bytes = await readFile(resolve(root, path)).catch(() => null);
      if (bytes) {
        response.writeHead(200, { "Content-Type": mime[path.split(".").pop()] });
        if (path === "index.html") {
          // Stand in for the release catalog without publishing or contacting a CDN.
          return response.end(
            bytes
              .toString()
              .replace(/<option value="([a-z-]+)"/g, (option, name) =>
                renderers.includes(name)
                  ? option +
                    ' data-release="v1.0.0" data-cdn="https://cdn.jsdelivr.net/gh/forbish/dynamic-backgrounds@' +
                    "a".repeat(40) +
                    '/"'
                  : option
              )
          );
        }
        return response.end(bytes);
      }
    }
    response.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  site = "http://127.0.0.1:" + server.address().port + prefix;
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    if (server?.listening) await new Promise((done) => server.close(done));
    await temp?.remove();
  }
});

async function open(t, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 800, height: 600 },
    colorScheme: "light",
    reducedMotion: "reduce",
    ...options,
  });
  const errors = [];
  // The browser still enforces the published stylesheet's CSP, CORS and integrity.
  await context.route(
    "https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@*/dist/glasskit-preset.css",
    (route) =>
      route.fulfill({
        body: preset,
        contentType: "text/css",
        headers: { "Access-Control-Allow-Origin": "*" },
      })
  );
  context.on("weberror", (event) => errors.push(event.error().message));
  context.setDefaultTimeout(10000);
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  return context.newPage();
}

async function download(page) {
  const ready = page.waitForEvent("download");
  await page.click("#download");
  const stream = await (await ready).createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks).toString();
}

const renderers = [
  "canyon-flow",
  "viridian",
  "gradient-ribbons",
  "shape-bokeh",
  "shape-field",
  "shape-canvas",
  "kaleidoscope",
];

function url(path = "") {
  return new URL(path, site).href;
}

async function visit(page, hash) {
  await page.goto(url("#" + hash));
  await page.waitForFunction(
    (name) =>
      document.querySelector("#wallpaper").value === name && !document.querySelector("#export").disabled,
    hash.split("?")[0]
  );
}

async function gallery(t, hash, options) {
  const page = await open(t, options);
  await visit(page, hash);
  return page;
}

function configFrom(html) {
  const match = html.match(/data-config='([^']+)'/);
  assert.ok(match, "Expected a data-config attribute");
  return JSON.parse(match[1]);
}

async function exportConfig(page) {
  await page.click("#export");
  const config = configFrom(await page.inputValue("#snippet"));
  await page.keyboard.press("Escape");
  return config;
}

module.exports = { gallery, open, visit, url, prefix, renderers, download, configFrom, exportConfig };
