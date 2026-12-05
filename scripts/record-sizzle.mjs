import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PROJECT_DIR = path.resolve(process.cwd());
const DIST_DIR = path.join(PROJECT_DIR, "dist");
const FRAMES_DIR = path.join(PROJECT_DIR, "sizzle-frames");
const OUT_VIDEO = path.join(PROJECT_DIR, "sizzle.mp4");

fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
fs.mkdirSync(FRAMES_DIR, { recursive: true });

const PORT = 4186;
const CDP_PORT = 9242;
const WIDTH = 1920;
const HEIGHT = 1080;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".json": "application/json; charset=utf-8",
};

const STAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1920px;
    height: 1080px;
    overflow: hidden;
    background: radial-gradient(circle at 50% 25%, #18202c 0%, #0b0e14 68%, #07090d 100%);
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    position: relative;
    width: 1920px;
    height: 1080px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .browser-shell {
    position: relative;
    width: 1700px;
    height: 980px;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.16);
    box-shadow: 0 40px 120px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(0, 0, 0, 0.6);
    display: flex;
    flex-direction: column;
    background: #14171d;
    transition:
      width 760ms cubic-bezier(0.22, 1, 0.36, 1),
      height 760ms cubic-bezier(0.22, 1, 0.36, 1),
      border-radius 760ms cubic-bezier(0.22, 1, 0.36, 1),
      border-color 600ms ease;
  }
  .browser-shell.is-maximized {
    width: 1920px;
    height: 1080px;
    border-radius: 0px;
    border-color: transparent;
  }
  .browser-chrome {
    height: 94px;
    background: #1b1f27;
    border-bottom: 1px solid rgba(255, 255, 255, 0.10);
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    overflow: hidden;
    transition: height 760ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease;
  }
  .browser-shell.is-maximized .browser-chrome {
    height: 0px;
    opacity: 0;
    border-bottom-width: 0;
  }
  .tab-bar {
    height: 44px;
    padding: 8px 16px 0;
    display: flex;
    align-items: flex-end;
    gap: 14px;
    background: #13161c;
  }
  .traffic-lights {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 11px;
    padding-left: 4px;
  }
  .dot { width: 12px; height: 12px; border-radius: 999px; }
  .dot.red { background: #ff5f57; }
  .dot.yellow { background: #febc2e; }
  .dot.green { background: #28c840; }
  .tab {
    height: 36px;
    padding: 0 18px;
    border-radius: 10px 10px 0 0;
    background: #1b1f27;
    color: #f0f4f8;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    font-weight: 600;
  }
  .tab-badge {
    width: 10px;
    height: 10px;
    background: #8bc9eb;
    border-radius: 2px;
  }
  .tab-ghost {
    height: 34px;
    padding: 0 16px;
    color: #7e8794;
    display: inline-flex;
    align-items: center;
    font-size: 13px;
  }
  .nav-bar {
    height: 50px;
    padding: 0 18px;
    display: flex;
    align-items: center;
    gap: 14px;
    background: #1b1f27;
  }
  .nav-icons {
    display: flex;
    gap: 12px;
    color: #9aa3b2;
    font-size: 17px;
    font-weight: 600;
    user-select: none;
  }
  .url-pill {
    flex: 1;
    height: 34px;
    border-radius: 999px;
    background: #101319;
    border: 1px solid rgba(139, 201, 235, 0.35);
    padding: 0 18px;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 15px;
    color: #e6eef8;
    font-family: "JetBrainsMono Nerd Font", "JetBrains Mono", ui-monospace, monospace;
  }
  .url-lock {
    color: #5eead4;
    font-size: 13px;
  }
  .url-dim { color: #7e8a9c; }
  .url-host { color: #ffffff; font-weight: 700; }
  .wasm-chip {
    margin-left: auto;
    padding: 4px 11px;
    border-radius: 999px;
    background: rgba(139, 201, 235, 0.16);
    border: 1px solid rgba(139, 201, 235, 0.48);
    color: #9bd6f7;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    font-family: "JetBrainsMono Nerd Font", "JetBrains Mono", ui-monospace, monospace;
  }
  .viewport-wrap {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    background: #101315;
  }
  iframe {
    width: 100%;
    height: 100%;
    border: none;
    display: block;
  }
  .cursor-ring {
    position: fixed;
    width: 34px;
    height: 34px;
    border-radius: 999px;
    border: 2.5px solid #ffffff;
    background: rgba(139, 201, 235, 0.25);
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.55);
    transform: translate(-50%, -50%);
    pointer-events: none;
    opacity: 0;
    z-index: 90;
    transition: opacity 180ms ease;
  }
  .cursor-ring.is-visible { opacity: 1; }

  .end-card {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 22px;
    background: rgba(11, 15, 22, 0.88);
    backdrop-filter: blur(18px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 380ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .end-card.is-visible { opacity: 1; }
  .end-logo {
    width: 280px;
    height: auto;
    margin-bottom: 6px;
  }
  .end-headline {
    font-size: 62px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #f6f9fc;
    text-align: center;
    line-height: 1.1;
  }
  .end-sub {
    font-size: 27px;
    font-weight: 500;
    color: #a9bacd;
    letter-spacing: -0.01em;
  }
  .end-url-row {
    margin-top: 14px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .end-url {
    padding: 14px 28px;
    background: #8bc9eb;
    color: #0b1216;
    font-family: "JetBrainsMono Nerd Font", "JetBrains Mono", ui-monospace, monospace;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.01em;
  }
  .end-meta {
    padding: 14px 22px;
    border: 1px solid rgba(139, 201, 235, 0.45);
    color: #d6e2ee;
    font-family: "JetBrainsMono Nerd Font", "JetBrains Mono", ui-monospace, monospace;
    font-size: 18px;
    font-weight: 600;
  }
</style>
</head>
<body>
  <div class="stage">
    <div id="shell" class="browser-shell">
      <div class="browser-chrome">
        <div class="tab-bar">
          <div class="traffic-lights">
            <span class="dot red"></span>
            <span class="dot yellow"></span>
            <span class="dot green"></span>
          </div>
          <div class="tab">
            <span class="tab-badge"></span>
            <span>Omarchy Theme Playground</span>
          </div>
          <div class="tab-ghost">github.com/omacom/omarchy-theme-registry</div>
        </div>
        <div class="nav-bar">
          <div class="nav-icons"><span>←</span><span>→</span><span>↻</span></div>
          <div class="url-pill">
            <span class="url-lock">🔒</span>
            <span><span class="url-dim">https://</span><span class="url-host">keylimesoda.github.io/omarchy-themes-live/</span><span id="url-hash" class="url-dim">#lumon</span></span>
          </div>
          <div class="wasm-chip">RUST / WASM · WEBSITE</div>
        </div>
      </div>
      <div class="viewport-wrap">
        <iframe id="app" src="/index.html#lumon"></iframe>
      </div>
    </div>
  </div>

  <div id="cursor" class="cursor-ring"></div>

  <div id="endcard" class="end-card">
    <svg class="end-logo" fill="none" viewBox="0 0 1215 285" xmlns="http://www.w3.org/2000/svg">
      <g fill="#8bc9eb">
        <path clip-rule="evenodd" fill-rule="evenodd" d="m720 120h-15v15h-14.998v14.999l-60.002.001v15.002l90-.002v.002h.002l-.002 89.998h-15v15h-13v15h-17v-89.998h-45v90l-45-.002v-89.998h-14.998v-30h14.998v-15.002h-14.998v-30.001h14.998v-75h15v-14.997h15v-15.002h105.002zm-90-.001h45v-74.997h-45z"/>
        <path clip-rule="evenodd" fill-rule="evenodd" d="m105 30.002h15v14.997h15v180.001h-15v15h-15v15.002h-75v-15.002h-15v-15h-15v-180.001h15v-14.997h15v-15.002h75zm-60 194.998h45v-179.998h-45z"/>
        <path d="m300 15h60v15h15v14.999h15v180.001h-15v15h-15v15h-15l-.004-209.998h-44.994v-.002h-.002v210.002h-45v-210h-44.998v179.997h-.002v30.003h-15v-15.002h-15v-15h-14.998v-180.001h14.998v-14.999h15v-15h60v-15h45z"/>
        <path clip-rule="evenodd" fill-rule="evenodd" d="m555 225h-15v15h-15v15h-15v-105.001l-44.998.001v105.002h-45.002v-105.002h-15v-30.001h15v-75h15.002v-14.997h15v-15.002h105zm-89.998-105.001h44.998v-74.997h-44.998z"/>
        <path d="m885 75h-15v15h-15v15h-15v-59.998h-45v179.998h45v-59.998h15v14.997h15v15.001h15v30h-15v15h-15v15.002l-105-.002v-210.001h14.998v-14.997h15.002v-15.002h105z"/>
        <path d="m960 119.999h45v-104.999h15v15h15v14.999h15v75.001h15v15h-15v90h-15v15h-15v15h-15v-105h-45v105.002l-45-.002v-105h-30v-15h15v-15.001h15v-75h15v-14.997h15v-15.002h15z"/>
        <path d="m1125 119.999h45v-104.999h15v15h15v15h15v180h-15v15h-15v15.002l-75-.002v-15h-15v-15h-15v-45.001h15v-14.997-.002h30v60h45v-75h-90v-105.001h15v-14.997h15v-15.002h15z"/>
      </g>
    </svg>
    <div class="end-headline">Find your next Omarchy theme.</div>
    <div class="end-sub">Real themes. Live previews. No installation.</div>
    <div class="end-url-row">
      <div class="end-url">keylimesoda.github.io/omarchy-themes-live</div>
      <div class="end-meta">Rust / WASM · 192 Themes</div>
    </div>
  </div>
</body>
</html>`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Lightweight static server for dist/ + /__sizzle_stage.html with HTTP Range support for MP4 videos
const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath === "/__sizzle_stage.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(STAGE_HTML);
    return;
  }

  const rel = urlPath === "/" ? "index.html" : decodeURIComponent(urlPath.replace(/^\/+/, ""));
  const full = path.resolve(DIST_DIR, rel);
  if (!full.startsWith(DIST_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const stat = fs.statSync(full);
  const ext = path.extname(full).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");

  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Content-Length": end - start + 1,
      });
      fs.createReadStream(full, { start, end }).pipe(res);
      return;
    }
  }
  res.writeHead(200, { "Content-Length": stat.size });
  fs.createReadStream(full).pipe(res);
});

await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

const chrome = spawn(
  "/usr/bin/chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    `--remote-debugging-port=${CDP_PORT}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    "about:blank",
  ],
  { stdio: "ignore" }
);

async function waitForHttp(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

try {
  await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const targets = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`).then((r) => r.json());
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res);
    ws.addEventListener("error", rej);
  });

  let reqId = 1;
  const pending = new Map();
  const frames = [];
  let frameSeq = 0;
  let recording = false;

  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === "Page.screencastFrame") {
      const { data, metadata, sessionId } = msg.params;
      ws.send(JSON.stringify({ id: reqId++, method: "Page.screencastFrameAck", params: { sessionId } }));
      if (recording) {
        const idx = frameSeq++;
        const file = path.join(FRAMES_DIR, `frame_${String(idx).padStart(5, "0")}.jpg`);
        fs.writeFileSync(file, Buffer.from(data, "base64"));
        frames.push({ file, ts: metadata?.timestamp || performance.now() / 1000 });
      }
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = reqId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = (expression) =>
    send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });

  // Load stage with real browser chrome + Lumon inside iframe
  await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/__sizzle_stage.html` });
  await sleep(950);

  // Start recording!
  recording = true;
  await send("Page.startScreencast", {
    format: "jpeg",
    quality: 92,
    maxWidth: WIDTH,
    maxHeight: HEIGHT,
    everyNthFrame: 1,
  });

  // === ACT 1 (0.0s - 3.0s): THE REVEAL — Unmistakable browser chrome -> smooth maximize ===
  console.log("0-3s: The Reveal (browser chrome + address bar -> maximize)");
  await sleep(1900);
  await evalJs(`document.getElementById("shell").classList.add("is-maximized")`);
  await sleep(1050);

  // === ACT 2 (3.0s - 7.0s): RAPID DRAMATIC THEME SWITCHING (Retro 82 -> Everforest/Tokyo -> Catppuccin Latte) ===
  console.log("3-7s: Rapid dramatic theme switching");
  // Helper inside iframe: click theme cleanly via catalog modal or quick hash? Clicking via catalog is instantaneous (1 frame!)
  const selectThemeInIframe = async (nameSubstr) => {
    await evalJs(`(() => {
      const doc = document.getElementById("app").contentDocument;
      doc.querySelector(".dock-theme-btn")?.click();
    })()`);
    await sleep(40);
    await evalJs(`(() => {
      const doc = document.getElementById("app").contentDocument;
      Array.from(doc.querySelectorAll(".theme-card"))
        .find(c => c.textContent.includes(${JSON.stringify(nameSubstr)}))?.click();
    })()`);
  };

  // Switch 1: Retro 82 (amber/teal + vinyl MP4 intro)
  await selectThemeInIframe("Retro 82");
  await sleep(1450);

  // Switch 2: Hackerman or Everforest or Gruvbox -> Gruvbox warm earth or Tokyo Night electric -> let's do Tokyo Night!
  await selectThemeInIframe("Tokyo Night");
  await sleep(1250);

  // Switch 3: Catppuccin Latte (dramatic Dark -> Light!)
  await selectThemeInIframe("Catppuccin Latte");
  await sleep(1250);

  // === ACT 3 (7.0s - 12.0s): INTERACTIVE SIDE-BY-SIDE COMPARISON SLIDER ===
  console.log("7-12s: Interactive side-by-side comparison slider");
  await evalJs(`(() => {
    const win = document.getElementById("app").contentWindow;
    win.dispatchEvent(new KeyboardEvent("keydown", { key: "c", bubbles: true }));
  })()`);
  await sleep(450);

  // Show cursor ring and smoothly glide the comparison slider: 50% -> 16% -> 84% -> 50%
  const moveCursor = (x, y, visible = true) =>
    evalJs(`(() => {
      const c = document.getElementById("cursor");
      c.style.left = "${x}px";
      c.style.top = "${y}px";
      c.classList.toggle("is-visible", ${visible});
    })()`);

  const startX = Math.round(WIDTH * 0.5);
  const midY = Math.round(HEIGHT * 0.5);
  await moveCursor(startX, midY, true);
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: startX,
    y: midY,
    button: "left",
    clickCount: 1,
  });

  const dragWaypoints = [
    ...Array.from({ length: 18 }, (_, i) => 0.50 - (0.34 * (i + 1)) / 18),
    ...Array.from({ length: 32 }, (_, i) => 0.16 + (0.68 * (i + 1)) / 32),
    ...Array.from({ length: 18 }, (_, i) => 0.84 - (0.34 * (i + 1)) / 18),
  ];

  for (const frac of dragWaypoints) {
    const x = Math.round(WIDTH * frac);
    await moveCursor(x, midY, true);
    await send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x,
      y: midY,
      button: "left",
      buttons: 1,
    });
    await sleep(42);
  }

  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: startX,
    y: midY,
    button: "left",
    clickCount: 1,
  });
  await moveCursor(startX, midY, false);
  await sleep(550);

  // === ACT 4 (12.0s - 15.0s): CLEAN CALL TO ACTION END CARD ===
  console.log("12-15s: Call to action end card");
  await evalJs(`document.getElementById("endcard").classList.add("is-visible")`);
  await sleep(2700);

  recording = false;
  await send("Page.stopScreencast");
  ws.close();

  console.log(`Recorded ${frames.length} frames. Encoding 15s 1080p sizzle.mp4...`);
  const listPath = path.join(FRAMES_DIR, "concat.txt");
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const cur = frames[i];
    const next = frames[i + 1];
    const rawDur = next ? next.ts - cur.ts : 0.08;
    const dur = Math.max(0.016, Math.min(0.65, rawDur));
    lines.push(`file '${cur.file.replace(/'/g, "'\\''")}'`);
    lines.push(`duration ${dur.toFixed(4)}`);
  }
  lines.push(`file '${frames[frames.length - 1].file.replace(/'/g, "'\\''")}'`);
  fs.writeFileSync(listPath, lines.join("\n"));

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-vf",
      "fps=30,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "19",
      "-movflags",
      "+faststart",
      OUT_VIDEO,
    ],
    { stdio: "inherit" }
  );

  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  const sizeMb = (fs.statSync(OUT_VIDEO).size / (1024 * 1024)).toFixed(2);
  console.log(`Done! Created ${OUT_VIDEO} (${sizeMb} MB)`);
} finally {
  chrome.kill("SIGTERM");
  server.close();
}
