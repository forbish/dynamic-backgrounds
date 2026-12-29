const heavy = {
  "canyon-flow": { erosion: 200, scale: 40, layers: 32 },
  "shape-bokeh": { aperture: "star", count: 48, scale: [80, 170], starburst: 80, burstScale: [60, 135] },
  "shape-canvas": { count: 30, wide: 10, depth: [400, 400], scale: [95, 300], curved: true },
  "shape-field": { depth: [180, 180], scale: [200, 200], count: 10 },
  "gradient-ribbons": { count: 8 },
  kaleidoscope: { layers: 20, folds: 14, speed: [250, 250] },
};

const byId = (id) => document.getElementById(id);
const wall = byId("wall"),
  preset = byId("preset"),
  scene = byId("scene"),
  note = byId("note"),
  copy = byId("copy");
const query = new URLSearchParams(location.search);
if (Object.hasOwn(heavy, query.get("wall"))) wall.value = query.get("wall");
const renderer = wall.value;
const stress = query.get("heavy") === "1";
const fast = query.get("hz") !== "60";
const limited = stress && renderer === "shape-bokeh";
preset.selectedIndex = Number(stress);
byId("normal").setAttribute("aria-pressed", !fast);
byId("fast").setAttribute("aria-pressed", fast);

function run(hz = fast ? 120 : 60) {
  location.replace("?" + new URLSearchParams({ wall: wall.value, heavy: preset.selectedIndex, hz }));
}
wall.onchange = preset.onchange = () => run();
byId("normal").onclick = () => run(60);
byId("fast").onclick = () => run(120);

const dark = matchMedia("(prefers-color-scheme: dark)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function theme() {
  document.documentElement.dataset.theme = dark.matches ? "dark" : "light";
}
theme();
dark.addEventListener("change", theme);
scene.className = renderer;
scene.dataset.config = JSON.stringify({ seed: 1234, ...(stress && heavy[renderer]) });
if (renderer !== "kaleidoscope") {
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = renderer + "/" + renderer + ".css";
  document.head.append(sheet);
}

const rows = [];
function clear(message) {
  rows.length = 0;
  copy.disabled = true;
  byId("browser").textContent = byId("draws").textContent = byId("cap").textContent = "–";
  note.textContent = message;
}
const script = document.createElement("script");
// Use the renderer's own clock. A second animation loop would skew the comparison.
script.frameMeter = {
  reset() {
    clear("Measuring browser callbacks…");
    this.cap = 60;
    this.start = null;
    this.required = 2;
    this.ticks = this.draws = this.good = this.misses = 0;
  },
  sample(now, base, quality) {
    if (this.start === null) {
      this.start = this.previous = now;
      this.draws = 0;
      this.cap = base;
      return;
    }
    const eligible = fast && !limited && base === 60 && !quality;
    this.misses = now - this.previous > 11 ? this.misses + 1 : 0;
    this.previous = now;
    if (!eligible || this.misses >= 3) this.backOff(base);
    this.ticks++;
    const elapsed = now - this.start;
    if (elapsed >= 1000) {
      const callbacks = Math.round((this.ticks * 1000) / elapsed);
      const draws = Math.round((this.draws * 1000) / elapsed);
      rows.push([callbacks, draws, this.cap].join("/"));
      if (rows.length > 10) rows.shift();
      this.ticks = this.draws = 0;
      this.start = now;

      // Require two fast seconds. After a failed trial, require eight before retrying.
      if (!eligible || !draws || callbacks < 115 || this.misses >= 3) this.backOff(base);
      else if (++this.good >= this.required) this.cap = 120;
      byId("browser").textContent = callbacks;
      byId("draws").textContent = draws;
      byId("cap").textContent = this.cap;
      let message = "Measuring browser callbacks…";
      if (!draws) message = "No WebGL draws. Showing the fallback.";
      else if (base < 60 || quality) message = "Backing off under load.";
      else if (!fast) message = "Standard adaptive rendering.";
      else if (limited) message = "Heavy Bokeh stays at 60 fps or below.";
      else if (this.cap === 120) message = "120 fps trial active.";
      else if (callbacks < 115) message = "Below 115 callbacks/s. Cap stays at 60.";
      else if (this.required === 8) message = "Waiting for eight steady seconds.";
      if (note.textContent !== message) note.textContent = message;
      copy.disabled = false;
    }
  },
  backOff(base) {
    if (this.cap === 120) this.required = 8;
    this.good = 0;
    this.cap = base;
  },
};
copy.onclick = async () => {
  const report = [
    wall.selectedOptions[0].text,
    preset.value,
    fast ? "Try 120" : "60 fps",
    note.textContent,
    "Callbacks/draws/cap per second",
    rows.join(", "),
  ].join(" · ");
  try {
    await navigator.clipboard.writeText(report);
    copy.textContent = "Copied";
    setTimeout(() => (copy.textContent = "Copy result"), 1500);
  } catch {
    prompt("Copy these readings", report);
  }
};

function motion() {
  if (reduced.matches) clear("Reduce Motion is on. Animation is paused.");
  else if (document.hidden) clear("Animation is paused.");
  else script.frameMeter.reset();
}
motion();
reduced.addEventListener("change", motion);
document.addEventListener("visibilitychange", motion);
script.onerror = () => clear("Could not load the background. Reload to retry.");
script.onload = () => {
  if (!reduced.matches && !document.hidden && !scene.querySelector("canvas:not([hidden])"))
    clear("WebGL unavailable. Showing the fallback.");
};
script.src = renderer + "/" + renderer + ".js";
document.body.append(script);
