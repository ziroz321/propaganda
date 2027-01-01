import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { listTemplates } from "./template-registry.js";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
};

function renderShellHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>PROPAGANDA — Live Template Preview Studio</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #07080a;
    --panel: #111318;
    --elev: #181b22;
    --border: rgba(255,255,255,0.09);
    --text: #f4f4f5;
    --muted: #a1a1aa;
    --crimson: #dc2626;
    --cyan: #22d3ee;
  }
  html, body { height: 100%; background: var(--bg); color: var(--text); font-family: "Inter", "Segoe UI", system-ui, sans-serif; overflow: hidden; }
  .app { display: grid; grid-template-columns: 310px 1fr 340px; height: 100vh; }
  .sidebar { background: var(--panel); border-right: 1px solid var(--border); display: flex; flex-direction: column; min-height: 0; }
  .brand { padding: 16px 18px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
  .brand h1 { font-size: 14px; letter-spacing: 0.14em; font-weight: 800; color: #fff; }
  .brand span { font-size: 11px; color: var(--crimson); font-weight: 700; font-family: monospace; }
  .filters { padding: 12px; display: flex; flex-direction: column; gap: 8px; border-bottom: 1px solid var(--border); }
  .filters input, .filters select {
    width: 100%; background: var(--elev); border: 1px solid var(--border); color: var(--text);
    padding: 8px 10px; border-radius: 6px; font-size: 13px; outline: none;
  }
  .filters input:focus, .filters select:focus { border-color: var(--crimson); }
  .list { overflow-y: auto; flex: 1; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .item {
    padding: 10px 12px; border-radius: 8px; border: 1px solid transparent; cursor: pointer;
    background: rgba(255,255,255,0.02); transition: background 0.12s, border-color 0.12s;
  }
  .item:hover { background: rgba(255,255,255,0.05); }
  .item.active { background: rgba(220,38,38,0.14); border-color: rgba(220,38,38,0.55); }
  .item-title { font-size: 13px; font-weight: 700; color: #fff; display: flex; justify-content: space-between; gap: 8px; }
  .item-id { font-size: 11px; color: var(--muted); font-family: monospace; margin-top: 2px; }
  .item-cat { font-size: 10px; color: var(--cyan); font-family: monospace; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.06em; }

  .stage-col { display: flex; flex-direction: column; min-width: 0; background: #040507; }
  .stage-header {
    padding: 12px 20px; border-bottom: 1px solid var(--border); background: var(--panel);
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
  }
  .stage-header h2 { font-size: 15px; font-weight: 700; }
  .stage-header p { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .stage-wrap {
    flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; min-height: 0; overflow: hidden;
  }
  .viewport-box {
    position: relative; width: 100%; max-width: 1120px; aspect-ratio: 16 / 9;
    background: #000; border: 1px solid rgba(255,255,255,0.14); border-radius: 8px; overflow: hidden;
    box-shadow: 0 24px 64px rgba(0,0,0,0.75);
  }
  #tpl-frame {
    position: absolute; top: 0; left: 0; width: 1920px; height: 1080px; border: 0;
    transform-origin: 0 0; background: #000;
  }
  .controls {
    padding: 14px 20px; background: var(--panel); border-top: 1px solid var(--border);
    display: flex; flex-direction: column; gap: 10px;
  }
  .scrub-row { display: flex; align-items: center; gap: 12px; }
  .scrub-row input[type="range"] { flex: 1; accent-color: var(--crimson); cursor: pointer; }
  .timecode { font-family: monospace; font-size: 12px; color: #fff; min-width: 135px; text-align: right; }
  .btn-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  button {
    background: var(--elev); color: var(--text); border: 1px solid var(--border);
    padding: 7px 12px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;
  }
  button:hover { border-color: rgba(255,255,255,0.3); }
  button.primary { background: var(--crimson); border-color: var(--crimson); color: #fff; }
  button.active { border-color: var(--cyan); color: var(--cyan); }
  .spacer { flex: 1; }

  .inspector { background: var(--panel); border-left: 1px solid var(--border); display: flex; flex-direction: column; min-height: 0; }
  .inspector-head { padding: 14px 16px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
  .inspector-head h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); }
  .sheet-box { padding: 12px 16px; border-bottom: 1px solid var(--border); }
  .sheet-box img { width: 100%; border-radius: 6px; border: 1px solid var(--border); display: block; background: #000; }
  .cfg-wrap { flex: 1; display: flex; flex-direction: column; padding: 12px 16px; gap: 8px; min-height: 0; }
  .cfg-wrap textarea {
    flex: 1; width: 100%; resize: none; background: #090b0f; color: #e4e4e7;
    border: 1px solid var(--border); border-radius: 6px; padding: 10px;
    font-family: "JetBrains Mono", Consolas, monospace; font-size: 12px; line-height: 1.5; outline: none;
  }
  .cfg-wrap textarea:focus { border-color: var(--cyan); }
  .cfg-err { font-size: 11px; color: #f87171; min-height: 16px; font-family: monospace; }
</style>
</head>
<body>
<div class="app">
  <aside class="sidebar">
    <div class="brand">
      <h1>PROPAGANDA STUDIO</h1>
      <span id="tpl-count">0 TEMPLATES</span>
    </div>
    <div class="filters">
      <input id="search" type="text" placeholder="Search templates..." />
      <select id="cat-filter"><option value="all">All Categories</option></select>
    </div>
    <div class="list" id="tpl-list"></div>
  </aside>

  <main class="stage-col">
    <div class="stage-header">
      <div>
        <h2 id="cur-name">Select a template</h2>
        <p id="cur-desc">Live 60fps HyperFrames seek() preview — zero rendering required.</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button id="btn-prev">Prev</button>
        <button id="btn-next">Next</button>
      </div>
    </div>
    <div class="stage-wrap">
      <div class="viewport-box" id="viewport-box">
        <iframe id="tpl-frame" title="Template Preview"></iframe>
      </div>
    </div>
    <div class="controls">
      <div class="scrub-row">
        <input id="scrubber" type="range" min="0" max="5" step="0.01" value="0" />
        <div class="timecode" id="timecode">0.00s / 5.00s</div>
      </div>
      <div class="btn-row">
        <button id="btn-play" class="primary">Play</button>
        <button id="btn-restart">Restart</button>
        <button id="btn-step-back">-1f</button>
        <button id="btn-step-fwd">+1f</button>
        <button id="btn-loop" class="active">Loop: ON</button>
        <div class="spacer"></div>
        <button data-speed="0.5">0.5x</button>
        <button data-speed="1" class="active">1x</button>
        <button data-speed="1.5">1.5x</button>
      </div>
    </div>
  </main>

  <aside class="inspector">
    <div class="inspector-head">
      <h3>Contact Sheet & Config</h3>
      <button id="btn-apply" class="primary">Apply Config</button>
    </div>
    <div class="sheet-box">
      <img id="sheet-img" alt="Contact Sheet" />
    </div>
    <div class="cfg-wrap">
      <textarea id="cfg-editor" spellcheck="false"></textarea>
      <div class="cfg-err" id="cfg-err"></div>
    </div>
  </aside>
</div>
<script>
let templates = [];
let filtered = [];
let current = null;
let playing = true;
let loop = true;
let speed = 1;
let curTime = 0;
let duration = 5;
let lastTs = null;
let frameReady = false;

const listEl = document.getElementById("tpl-list");
const searchEl = document.getElementById("search");
const catEl = document.getElementById("cat-filter");
const frameEl = document.getElementById("tpl-frame");
const boxEl = document.getElementById("viewport-box");
const scrubber = document.getElementById("scrubber");
const timecode = document.getElementById("timecode");
const btnPlay = document.getElementById("btn-play");
const btnLoop = document.getElementById("btn-loop");
const cfgEditor = document.getElementById("cfg-editor");
const cfgErr = document.getElementById("cfg-err");
const sheetImg = document.getElementById("sheet-img");

function resizeFrame() {
  const rect = boxEl.getBoundingClientRect();
  const scale = rect.width / 1920;
  frameEl.style.transform = "scale(" + scale + ")";
}
window.addEventListener("resize", resizeFrame);

function seekFrame(t) {
  curTime = Math.max(0, Math.min(duration, t));
  scrubber.value = curTime.toFixed(3);
  timecode.textContent = curTime.toFixed(2) + "s / " + duration.toFixed(2) + "s";
  if (!frameReady) return;
  try {
    const win = frameEl.contentWindow;
    if (win && win.__hf && typeof win.__hf.seek === "function") {
      win.__hf.seek(curTime);
    } else if (win && win.__timelines && current && win.__timelines[current.id]) {
      win.__timelines[current.id].seek(curTime);
    }
  } catch (e) {}
}

function tick(ts) {
  if (lastTs !== null && playing && frameReady) {
    const dt = Math.min(0.1, (ts - lastTs) / 1000) * speed;
    let next = curTime + dt;
    if (next >= duration) {
      if (loop) next = 0;
      else { next = duration; playing = false; btnPlay.textContent = "Play"; }
    }
    seekFrame(next);
  }
  lastTs = ts;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function renderList() {
  const q = searchEl.value.trim().toLowerCase();
  const cat = catEl.value;
  filtered = templates.filter(t => {
    const matchCat = cat === "all" || t.category === cat;
    const matchQ = !q || t.id.includes(q) || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  listEl.innerHTML = "";
  for (const t of filtered) {
    const div = document.createElement("div");
    div.className = "item" + (current && current.id === t.id ? " active" : "");
    div.innerHTML = '<div class="item-title"><span>' + t.name + '</span></div>' +
      '<div class="item-id">' + t.id + '</div>' +
      '<div class="item-cat">' + t.category + '</div>';
    div.onclick = () => selectTemplate(t);
    listEl.appendChild(div);
  }
}

function selectTemplate(tpl, customCfg) {
  current = tpl;
  frameReady = false;
  document.getElementById("cur-name").textContent = tpl.name + " (" + tpl.id + ")";
  document.getElementById("cur-desc").textContent = tpl.description;
  const cfg = customCfg || tpl.defaultConfig;
  cfgEditor.value = JSON.stringify(cfg, null, 2);
  cfgErr.textContent = "";
  duration = Number(cfg.durationSec || 5);
  scrubber.max = String(duration);
  curTime = 0;
  sheetImg.src = "/contact-sheet/" + encodeURIComponent(tpl.id) + "?t=" + Date.now();
  const cfgParam = customCfg ? "?config=" + encodeURIComponent(JSON.stringify(customCfg)) : "";
  frameEl.onload = () => {
    frameReady = true;
    resizeFrame();
    seekFrame(0);
  };
  frameEl.src = "/render/" + encodeURIComponent(tpl.id) + cfgParam;
  renderList();
}

btnPlay.onclick = () => {
  playing = !playing;
  btnPlay.textContent = playing ? "Pause" : "Play";
};
document.getElementById("btn-restart").onclick = () => {
  seekFrame(0);
  playing = true;
  btnPlay.textContent = "Pause";
};
document.getElementById("btn-step-back").onclick = () => { playing = false; btnPlay.textContent = "Play"; seekFrame(curTime - 1/30); };
document.getElementById("btn-step-fwd").onclick = () => { playing = false; btnPlay.textContent = "Play"; seekFrame(curTime + 1/30); };
btnLoop.onclick = () => {
  loop = !loop;
  btnLoop.textContent = "Loop: " + (loop ? "ON" : "OFF");
  btnLoop.classList.toggle("active", loop);
};
scrubber.oninput = () => {
  playing = false;
  btnPlay.textContent = "Play";
  seekFrame(parseFloat(scrubber.value));
};
document.querySelectorAll("[data-speed]").forEach(btn => {
  btn.onclick = () => {
    speed = parseFloat(btn.dataset.speed);
    document.querySelectorAll("[data-speed]").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
  };
});
document.getElementById("btn-apply").onclick = () => {
  if (!current) return;
  try {
    const parsed = JSON.parse(cfgEditor.value);
    cfgErr.textContent = "";
    selectTemplate(current, parsed);
  } catch (err) {
    cfgErr.textContent = "Invalid JSON: " + err.message;
  }
};
document.getElementById("btn-prev").onclick = () => {
  if (!filtered.length || !current) return;
  const i = filtered.findIndex(t => t.id === current.id);
  selectTemplate(filtered[(i - 1 + filtered.length) % filtered.length]);
};
document.getElementById("btn-next").onclick = () => {
  if (!filtered.length || !current) return;
  const i = filtered.findIndex(t => t.id === current.id);
  selectTemplate(filtered[(i + 1) % filtered.length]);
};
searchEl.oninput = renderList;
catEl.onchange = renderList;

window.addEventListener("keydown", (e) => {
  if (e.target === cfgEditor || e.target === searchEl) return;
  if (e.code === "Space") { e.preventDefault(); btnPlay.click(); }
  else if (e.code === "ArrowRight") { e.preventDefault(); document.getElementById("btn-step-fwd").click(); }
  else if (e.code === "ArrowLeft") { e.preventDefault(); document.getElementById("btn-step-back").click(); }
});

(async () => {
  const res = await fetch("/api/templates");
  templates = await res.json();
  document.getElementById("tpl-count").textContent = templates.length + " TEMPLATES";
  const cats = [...new Set(templates.map(t => t.category))].sort();
  for (const c of cats) {
    const opt = document.createElement("option");
    opt.value = c; opt.textContent = c;
    catEl.appendChild(opt);
  }
  btnPlay.textContent = "Pause";
  renderList();
  if (templates.length) selectTemplate(templates[0]);
  setTimeout(resizeFrame, 50);
})();
</script>
</body>
</html>`;
}

export function startTemplatePreviewServer(repoRoot: string, port = 4175): void {
  const templatesRoot = resolve(repoRoot, "templates");
  const brandAssetsRoot = resolve(repoRoot, "packages", "brand-kit", "assets");

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
    const pathname = url.pathname;

    if (pathname === "/" || pathname === "/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderShellHtml());
      return;
    }

    if (pathname === "/api/templates") {
      const list = listTemplates(templatesRoot).map((t) => ({
        id: t.id,
        name: t.manifest.name,
        category: t.manifest.category,
        description: t.manifest.description,
        tags: t.manifest.tags,
        defaultConfig: t.defaultConfig,
      }));
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(list));
      return;
    }

    if (pathname.startsWith("/render/")) {
      const id = decodeURIComponent(pathname.slice("/render/".length));
      const tpl = listTemplates(templatesRoot).find((t) => t.id === id);
      if (!tpl) {
        res.writeHead(404);
        res.end("Template not found");
        return;
      }
      let cfg = tpl.defaultConfig;
      const override = url.searchParams.get("config");
      if (override) {
        try {
          cfg = { ...cfg, ...JSON.parse(override) };
        } catch {
          // ignore malformed override
        }
      }
      const durationSec = Number(cfg.durationSec ?? 5);
      const resolvedCfgJson = JSON.stringify(cfg).replaceAll("@brand-kit/", "/brand-assets/");
      const htmlRaw = readFileSync(tpl.entryPath, "utf8");
      const injected = htmlRaw
        .replace("/*__PROPAGANDA_CONFIG__*/", `window.__PROPAGANDA_CONFIG__ = ${resolvedCfgJson};`)
        .replace(/data-duration="[^"]*"/, `data-duration="${durationSec}"`);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(injected);
      return;
    }

    if (pathname.startsWith("/contact-sheet/")) {
      const id = decodeURIComponent(pathname.slice("/contact-sheet/".length));
      const tpl = listTemplates(templatesRoot).find((t) => t.id === id);
      if (!tpl || !existsSync(tpl.contactSheetPath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": "image/png" });
      res.end(readFileSync(tpl.contactSheetPath));
      return;
    }

    if (pathname.startsWith("/brand-assets/")) {
      const rel = decodeURIComponent(pathname.slice("/brand-assets/".length));
      const target = resolve(brandAssetsRoot, rel);
      if (!target.startsWith(brandAssetsRoot) || !existsSync(target) || !statSync(target).isFile()) {
        res.writeHead(404);
        res.end("Asset not found");
        return;
      }
      const mime = MIME[extname(target).toLowerCase()] ?? "application/octet-stream";
      res.writeHead(200, { "Content-Type": mime });
      res.end(readFileSync(target));
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  server.listen(port, "127.0.0.1", () => {
    console.log(`PROPAGANDA Live Template Preview Studio running at http://127.0.0.1:${port}`);
  });
}
