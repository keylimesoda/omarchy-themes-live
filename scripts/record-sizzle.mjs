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
    background: radial-gradient(circle at 50% 22%, #1d222b 0%, #0e1015 70%, #090a0e 100%);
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
  /* Neutral, unthemed desktop Chrome browser shell — stays visible the whole video! */
  .browser-shell {
    position: relative;
    width: 1740px;
    height: 988px;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 36px 110px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(0, 0, 0, 0.65);
    display: flex;
    flex-direction: column;
    background: #202124;
    transition:
      width 950ms cubic-bezier(0.22, 1, 0.36, 1),
      height 950ms cubic-bezier(0.22, 1, 0.36, 1),
      border-radius 950ms cubic-bezier(0.22, 1, 0.36, 1),
      border-color 700ms ease;
  }
  .browser-shell.is-expanded {
    width: 1920px;
    height: 1080px;
    border-radius: 0px;
    border-color: transparent;
  }
  .browser-chrome {
    height: 82px;
    background: #35363a;
    border-bottom: 1px solid #1e1f22;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    user-select: none;
  }
  .tab-bar {
    height: 38px;
    padding: 6px 14px 0;
    display: flex;
    align-items: flex-end;
    gap: 12px;
    background: #202124;
  }
  .traffic-lights {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 10px;
    padding-left: 4px;
  }
  .dot { width: 12px; height: 12px; border-radius: 999px; }
  .dot.red { background: #ff5f57; }
  .dot.yellow { background: #febc2e; }
  .dot.green { background: #28c840; }
  .tab {
    height: 32px;
    padding: 0 16px;
    border-radius: 9px 9px 0 0;
    background: #35363a;
    color: #e8eaed;
    display: inline-flex;
    align-items: center;
    gap: 9px;
    font-size: 13px;
    font-weight: 500;
  }
  .tab-favicon {
    width: 12px;
    height: 12px;
    border: 2px solid #9aa0a6;
    border-radius: 2px;
  }
  .tab-close {
    color: #9aa0a6;
    font-size: 14px;
    margin-left: 8px;
  }
  .tab-ghost {
    height: 30px;
    padding: 0 12px;
    color: #9aa0a6;
    display: inline-flex;
    align-items: center;
    font-size: 12px;
  }
  .nav-bar {
    height: 44px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    background: #35363a;
  }
  .nav-icons {
    display: flex;
    gap: 12px;
    color: #bdc1c6;
    font-size: 16px;
    font-weight: 500;
  }
  .url-pill {
    flex: 1;
    height: 30px;
    border-radius: 999px;
    background: #202124;
    border: 1px solid #4a4c52;
    padding: 0 14px;
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 13.5px;
    color: #e8eaed;
  }
  .url-lock {
    color: #9aa0a6;
    font-size: 12px;
  }
  .url-dim { color: #9aa0a6; }
  .url-host { color: #f1f3f4; font-weight: 500; }
  .url-hash { color: #8ab4f8; font-family: "JetBrainsMono Nerd Font", ui-monospace, monospace; font-size: 13px; }
  .chrome-right-icons {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #bdc1c6;
    font-size: 12px;
  }
  .chrome-avatar {
    width: 22px;
    height: 22px;
    border-radius: 999px;
    background: #5f6368;
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
  }
  .viewport-wrap {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    background: #101315;
    overflow: hidden;
  }
  iframe {
    width: 100%;
    height: 100%;
    border: none;
    display: block;
  }
  .cursor-ring {
    position: fixed;
    width: 30px;
    height: 30px;
    border-radius: 999px;
    border: 2.5px solid rgba(255, 255, 255, 0.95);
    background: rgba(255, 255, 255, 0.18);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
    transform: translate(-50%, -50%) scale(1);
    pointer-events: none;
    opacity: 0;
    z-index: 90;
    transition: opacity 180ms ease, transform 120ms ease;
  }
  .cursor-ring.is-visible { opacity: 1; }
  .cursor-ring.is-down { transform: translate(-50%, -50%) scale(0.82); background: rgba(138, 180, 248, 0.35); }

  /* End card sits cleanly inside the unthemed browser viewport */
  .end-card {
    position: absolute;
    inset: 0;
    z-index: 80;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    background: rgba(11, 15, 22, 0.88);
    backdrop-filter: blur(18px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 550ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .end-card.is-visible { opacity: 1; }
  .end-logo {
    width: 260px;
    height: auto;
    margin-bottom: 4px;
  }
  .end-headline {
    font-size: 58px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #f6f9fc;
    text-align: center;
    line-height: 1.1;
  }
  .end-sub {
    font-size: 25px;
    font-weight: 500;
    color: #a9bacd;
  }
  .end-url-row {
    margin-top: 12px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .end-url {
    padding: 13px 26px;
    background: #8bc9eb;
    color: #0b1216;
    font-family: "JetBrainsMono Nerd Font", "JetBrains Mono", ui-monospace, monospace;
    font-size: 21px;
    font-weight: 800;
  }
  .end-meta {
    padding: 13px 20px;
    border: 1px solid rgba(139, 201, 235, 0.45);
    color: #d6e2ee;
    font-family: "JetBrainsMono Nerd Font", "JetBrains Mono", ui-monospace, monospace;
    font-size: 17px;
    font-weight: 600;
  }
  /* 1px invisible rAF pulse keeps Chromium screencast emitting steady 30fps frames */
  #fps-heartbeat {
    position: fixed;
    right: 0;
    bottom: 0;
    width: 1px;
    height: 1px;
    opacity: 0.01;
    pointer-events: none;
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
            <span class="tab-favicon"></span>
            <span>Omarchy Theme Playground</span>
            <span class="tab-close">×</span>
          </div>
          <div class="tab-ghost">+</div>
        </div>
        <div class="nav-bar">
          <div class="nav-icons"><span>←</span><span>→</span><span>↻</span></div>
          <div class="url-pill">
            <span class="url-lock">🔒</span>
            <span><span class="url-dim">https://</span><span class="url-host">keylimesoda.github.io/omarchy-themes-live/</span><span id="url-hash" class="url-hash">#lumon</span></span>
          </div>
          <div class="chrome-right-icons">
            <span class="chrome-avatar">R</span>
            <span>⋮</span>
          </div>
        </div>
      </div>
      <div class="viewport-wrap">
        <iframe id="app" src="/index.html#lumon"></iframe>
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
      </div>
    </div>
  </div>

  <div id="cursor" class="cursor-ring"></div>
  <div id="fps-heartbeat"></div>

  <script>
    // Continuously sync unthemed address bar hash with the live iframe hash + steady compositor heartbeat
    const hb = document.getElementById("fps-heartbeat");
    const hashEl = document.getElementById("url-hash");
    const iframe = document.getElementById("app");
    let tick = 0;
    function pulse() {
      tick = (tick + 1) % 2;
      hb.style.backgroundColor = tick ? "#010101" : "#020202";
      try {
        const h = iframe.contentWindow.location.hash || "#lumon";
        if (hashEl.textContent !== h) hashEl.textContent = h;
      } catch {}
      requestAnimationFrame(pulse);
    }
    requestAnimationFrame(pulse);
  </script>
</body>
</html>`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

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
  res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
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

  // Cursor state + smooth ease-in-out glide helper
  let curX = WIDTH * 0.5;
  let curY = HEIGHT * 0.62;
  const setCursorVisual = (x, y, visible = true, down = false) =>
    evalJs(`(() => {
      const c = document.getElementById("cursor");
      c.style.left = "${Math.round(x)}px";
      c.style.top = "${Math.round(y)}px";
      c.classList.toggle("is-visible", ${visible});
      c.classList.toggle("is-down", ${down});
    })()`);

  const glideCursorTo = async (toX, toY, durationMs = 480, dragging = false) => {
    const fromX = curX;
    const fromY = curY;
    const steps = Math.max(8, Math.round(durationMs / 24));
    for (let i = 1; i <= steps; i++) {
      const t = easeInOutCubic(i / steps);
      curX = fromX + (toX - fromX) * t;
      curY = fromY + (toY - fromY) * t;
      await setCursorVisual(curX, curY, true, dragging);
      if (dragging) {
        await send("Input.dispatchMouseEvent", {
          type: "mouseMoved",
          x: Math.round(curX),
          y: Math.round(curY),
          button: "left",
          buttons: 1,
        });
      }
      await sleep(24);
    }
  };

  const getIframeElCenter = async (selector) => {
    const res = await evalJs(`(() => {
      const iframe = document.getElementById("app");
      const ir = iframe.getBoundingClientRect();
      const el = iframe.contentDocument.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: ir.left + r.left + r.width / 2, y: ir.top + r.top + r.height / 2 };
    })()`);
    return res.result?.value || null;
  };

  const smoothClickIframeEl = async (selector, glideMs = 420) => {
    const pt = await getIframeElCenter(selector);
    if (!pt) return;
    await glideCursorTo(pt.x, pt.y, glideMs, false);
    await setCursorVisual(pt.x, pt.y, true, true);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(pt.x), y: Math.round(pt.y), button: "left", clickCount: 1 });
    await sleep(90);
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(pt.x), y: Math.round(pt.y), button: "left", clickCount: 1 });
    await setCursorVisual(pt.x, pt.y, true, false);
  };

  const switchThemeClean = async (slug) => {
    await evalJs(`(() => {
      const win = document.getElementById("app").contentWindow;
      win.location.hash = ${JSON.stringify("#" + slug)};
    })()`);
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/__sizzle_stage.html` });
  await sleep(1000);

  recording = true;
  await send("Page.startScreencast", {
    format: "jpeg",
    quality: 92,
    maxWidth: WIDTH,
    maxHeight: HEIGHT,
    everyNthFrame: 1,
  });

  // === ACT 1 (0.0s - 3.0s): THE REVEAL — Unthemed Chrome browser window -> smoothly expands, KEEPING browser bar ===
  console.log("Act 1: Unthemed browser reveal -> smooth fill (chrome stays visible)");
  await sleep(1650);
  await evalJs(`document.getElementById("shell").classList.add("is-expanded")`);
  await sleep(1100);

  // === ACT 2 (3.0s - 7.5s): CLICK '192 THEMES' PICKER -> SHOW GRID -> PICK RETRO 82 ===
  console.log("Act 2: Open 192 Themes Playground picker -> scroll & pick Retro 82");
  await smoothClickIframeEl('.dock-primary-btn', 440);
  await sleep(950);
  // Smoothly scroll the catalog grid slightly so viewers see dozens of pre-indexed themes + swatches
  await evalJs(`(() => {
    const grid = document.getElementById("app").contentDocument.querySelector(".catalog-grid");
    if (grid) grid.scrollTo({ top: 240, behavior: "smooth" });
  })()`);
  await sleep(750);
  // Find Retro 82 card center inside the catalog and smoothly glide cursor to click it!
  const retroPt = await evalJs(`(() => {
    const iframe = document.getElementById("app");
    const ir = iframe.getBoundingClientRect();
    const cards = Array.from(iframe.contentDocument.querySelectorAll(".theme-card"));
    const retro = cards.find(c => c.textContent.includes("Retro 82"));
    if (!retro) return null;
    retro.scrollIntoView({ block: "center" });
    const r = retro.getBoundingClientRect();
    return { x: ir.left + r.left + r.width / 2, y: ir.top + r.top + r.height / 2 };
  })()`);
  if (retroPt.result?.value) {
    const pt = retroPt.result.value;
    await glideCursorTo(pt.x, pt.y, 440, false);
    await setCursorVisual(pt.x, pt.y, true, true);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(pt.x), y: Math.round(pt.y), button: "left", clickCount: 1 });
    await sleep(90);
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(pt.x), y: Math.round(pt.y), button: "left", clickCount: 1 });
    await setCursorVisual(pt.x, pt.y, true, false);
  } else {
    await switchThemeClean("retro-82");
  }
  await sleep(1750);

  // === ACT 3: HORIZONTAL WALLPAPER FILMSTRIP + SLANTED -0.18 REVEAL ===
  console.log("Act 3: Horizontal wallpaper picker + slanted -0.18 reveal");
  await smoothClickIframeEl('button[title^="Pick Wallpaper"]', 420);
  await sleep(600);
  await smoothClickIframeEl('.bg-tray-item:nth-child(2)', 400);
  await sleep(1150);
  await smoothClickIframeEl('.bg-tray-close', 300);
  await setCursorVisual(curX, curY, false, false);
  await sleep(300);

  // === ACT 4: DARK -> LIGHT (UNTHEMED DARK CHROME ABOVE BRIGHT LIGHT DESKTOP!) + EXACT ABOUT SHEEN ===
  console.log("Act 4: Catppuccin Latte (Light) + exact Omarchy About with diagonal sheen");
  await switchThemeClean("catppuccin-latte");
  await sleep(1300);
  await smoothClickIframeEl('button[title^="About Omarchy"]', 380);
  await setCursorVisual(curX, curY, false, false);
  await sleep(1900);
  await evalJs(`document.getElementById("app").contentWindow.dispatchEvent(new KeyboardEvent("keydown", { key: "w", altKey: true, bubbles: true }))`);
  await sleep(300);

  // === ACT 5: INTERACTIVE SIDE-BY-SIDE COMPARISON SLIDER + DUAL DESKTOPS ===
  console.log("Act 5: Interactive side-by-side comparison slider + Dual desktops");
  await smoothClickIframeEl('button[title^="Interactive Side-by-Side"]', 400);
  await sleep(500);

  const sliderY = Math.round(82 + (HEIGHT - 82) * 0.5);
  await glideCursorTo(WIDTH * 0.5, sliderY, 360, false);
  await setCursorVisual(WIDTH * 0.5, sliderY, true, true);
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: Math.round(WIDTH * 0.5),
    y: sliderY,
    button: "left",
    clickCount: 1,
  });

  await glideCursorTo(WIDTH * 0.16, sliderY, 880, true);
  await sleep(180);
  await glideCursorTo(WIDTH * 0.84, sliderY, 1250, true);
  await sleep(180);
  await glideCursorTo(WIDTH * 0.5, sliderY, 840, true);

  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: Math.round(WIDTH * 0.5),
    y: sliderY,
    button: "left",
    clickCount: 1,
  });
  await setCursorVisual(WIDTH * 0.5, sliderY, true, false);
  await sleep(420);

  await smoothClickIframeEl('.h2h-center-controls button', 360);
  await setCursorVisual(curX, curY, false, false);
  await sleep(1300);

  // === ACT 6: CLEAN END CARD INSIDE THE UNTHEMED BROWSER ===
  console.log("Act 6: Call to action end card inside browser");
  await evalJs(`document.getElementById("endcard").classList.add("is-visible")`);
  await sleep(2700);

  recording = false;
  await send("Page.stopScreencast");
  ws.close();

  console.log(`Recorded ${frames.length} smooth frames. Encoding 1080p 30fps sizzle.mp4...`);
  const listPath = path.join(FRAMES_DIR, "concat.txt");
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const cur = frames[i];
    const next = frames[i + 1];
    const rawDur = next ? next.ts - cur.ts : 0.033;
    const dur = Math.max(0.016, Math.min(0.25, rawDur));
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
