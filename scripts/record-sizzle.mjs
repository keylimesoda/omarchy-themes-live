import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PROJECT_DIR = path.resolve(process.cwd());
const FRAMES_DIR = path.join(PROJECT_DIR, "sizzle-frames");
const OUT_VIDEO = path.join(PROJECT_DIR, "sizzle.mp4");

fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
fs.mkdirSync(FRAMES_DIR, { recursive: true });

const PORT = 4185;
const CDP_PORT = 9241;
const WIDTH = 1920;
const HEIGHT = 1080;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHttp(url, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const server = spawn("pnpm", ["preview", "--port", String(PORT), "--host", "127.0.0.1"], {
  cwd: PROJECT_DIR,
  stdio: "ignore",
});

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

try {
  await waitForHttp(`http://127.0.0.1:${PORT}/`);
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

  // Navigate to Lumon first and let WASM + first MP4 frame warm up
  await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/#lumon` });
  await sleep(700);

  // Start high-quality screencast recording
  recording = true;
  await send("Page.startScreencast", {
    format: "jpeg",
    quality: 92,
    maxWidth: WIDTH,
    maxHeight: HEIGHT,
    everyNthFrame: 1,
  });

  console.log("Scene 1: Lumon 3-tile borderless desktop + MP4 intro...");
  await sleep(3400);

  console.log("Scene 2: Switch to Retro 82 + horizontal wallpaper tray + slanted -0.18 reveal...");
  await evalJs(`
    document.querySelector(".dock-theme-btn")?.click();
  `);
  await sleep(350);
  await evalJs(`
    Array.from(document.querySelectorAll(".theme-card"))
      .find(c => c.textContent.includes("Retro 82"))?.click();
  `);
  await sleep(2200);
  // Open horizontal wallpaper filmstrip tray
  await evalJs(`document.querySelector(".dock-btn")?.click()`);
  await sleep(900);
  // Click 2nd wallpaper to trigger Omarchy's 840ms slanted -0.18 reveal!
  await evalJs(`document.querySelectorAll(".bg-tray-item")[1]?.click()`);
  await sleep(1600);
  // Close tray
  await evalJs(`document.querySelector(".bg-tray-close")?.click()`);
  await sleep(500);

  console.log("Scene 3: Switch to Catppuccin Latte (Light) + GTK/Material Chromium...");
  await evalJs(`document.querySelector(".dock-theme-btn")?.click()`);
  await sleep(300);
  await evalJs(`
    Array.from(document.querySelectorAll(".theme-card"))
      .find(c => c.textContent.includes("Catppuccin Latte"))?.click();
  `);
  await sleep(1400);
  await evalJs(`document.querySelectorAll(".bar-ws-btn")[1]?.click()`);
  await sleep(1900);

  console.log("Scene 4: Exact Omarchy About screen with diagonal sheen sweep...");
  await evalJs(`document.querySelectorAll(".bar-ws-btn")[2]?.click()`);
  await sleep(2400);

  console.log("Scene 5: Back to 3-tile main desktop -> Head-to-Head Curtain Wipe...");
  await evalJs(`document.querySelectorAll(".bar-ws-btn")[0]?.click()`);
  await sleep(450);
  await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }))`);
  await sleep(900);

  // Smoothly drag the H2H curtain handle across the screen: 50% -> 18% -> 82% -> 50%
  const dragWaypoints = [
    ...Array.from({ length: 18 }, (_, i) => 0.50 - (0.32 * (i + 1)) / 18),
    ...Array.from({ length: 28 }, (_, i) => 0.18 + (0.64 * (i + 1)) / 28),
    ...Array.from({ length: 18 }, (_, i) => 0.82 - (0.32 * (i + 1)) / 18),
  ];

  const startX = Math.round(WIDTH * 0.5);
  const midY = Math.round(HEIGHT * 0.5);
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: startX,
    y: midY,
    button: "left",
    clickCount: 1,
  });
  for (const frac of dragWaypoints) {
    await send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: Math.round(WIDTH * frac),
      y: midY,
      button: "left",
      buttons: 1,
    });
    await sleep(45);
  }
  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: startX,
    y: midY,
    button: "left",
    clickCount: 1,
  });
  await sleep(700);

  // Flip to Dual 50/50 Desktops
  await evalJs(`
    Array.from(document.querySelectorAll(".h2h-center-controls button"))
      .find(b => b.textContent.includes("Dual"))?.click();
  `);
  await sleep(1700);

  console.log("Scene 6: Exit H2H -> Catalog glimpse -> settle on Tokyo Night...");
  await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await sleep(400);
  await evalJs(`document.querySelector(".dock-theme-btn")?.click()`);
  await sleep(1100);
  await evalJs(`
    Array.from(document.querySelectorAll(".theme-card"))
      .find(c => c.textContent.includes("Tokyo Night"))?.click();
  `);
  await sleep(2200);

  recording = false;
  await send("Page.stopScreencast");
  ws.close();

  console.log(`Recorded ${frames.length} screencast frames. Encoding 1080p H.264 sizzle.mp4...`);
  if (frames.length < 10) {
    throw new Error("Too few frames captured from screencast.");
  }

  // Build ffmpeg concat manifest with real timestamps so pacing matches wall-clock reality
  const listPath = path.join(FRAMES_DIR, "concat.txt");
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const cur = frames[i];
    const next = frames[i + 1];
    const rawDur = next ? next.ts - cur.ts : 0.06;
    const dur = Math.max(0.016, Math.min(0.6, rawDur));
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
  server.kill("SIGTERM");
}
